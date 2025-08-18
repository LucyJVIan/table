'use client';

import { useState, useMemo, useCallback, useEffect } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper,
  SortingState,
  ColumnFiltersState,
  VisibilityState,
  RowSelectionState,
  FilterFn,
} from '@tanstack/react-table';
import './page.css';

interface DataRow {
  id: number;
  name: string;
  email: string;
  department: string;
  position: string;
  salary: number;
  status: string;
  startDate: string;
  manager: string;
  location: string;
  role: string; // Добавляем роль сотрудника
}

interface ApiResponse {
  employees: DataRow[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPrevPage: boolean;
  };
  filters: Record<string, string>;
  sort: Record<string, string>;
}

interface ReferenceData {
  departments: string[];
  positions: string[];
  managers: string[];
  locations: string[];
}

// Кастомная функция фильтрации с правилами
const customFilter: FilterFn<DataRow> = (row, columnId, filterValue: { type: string; value: string }): boolean => {
  const value = row.getValue(columnId);
  const filterType = filterValue.type;
  const filterText = filterValue.value;

  if (!filterText) return true;

  const stringValue = String(value).toLowerCase();
  const filterLower = filterText.toLowerCase();

  switch (filterType) {
    case 'contains':
      return stringValue.includes(filterLower);
    case 'notContains':
      return !stringValue.includes(filterLower);
    case 'startsWith':
      return stringValue.startsWith(filterLower);
    case 'endsWith':
      return stringValue.endsWith(filterLower);
    case 'empty':
      return !value || String(value).trim() === '';
    case 'notEmpty':
      return Boolean(value) && String(value).trim() !== '';
    case 'equals':
      return stringValue === filterLower;
    case 'notEqual':
      return stringValue !== filterLower;
    default:
      return true;
  }
};

export default function Home() {
  const [rowData, setRowData] = useState<DataRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [referenceData, setReferenceData] = useState<ReferenceData | null>(null);
  
  const [sorting, setSorting] = useState<SortingState>([]);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newRow, setNewRow] = useState<Partial<DataRow>>({});
  const [editingCell, setEditingCell] = useState<{ rowId: number; columnId: string } | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  
  // Состояние для зависимых полей
  const dependentFields = useMemo<Record<string, string[]>>(() => ({
    department: ['position', 'manager'], // При изменении отдела обновляются должность и менеджер
    position: ['salary'], // При изменении должности обновляется зарплата
    location: ['manager'] // При изменении локации обновляется менеджер
  }), []);
  
  // Состояние пагинации
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  
  // Состояние фильтров
  const [searchTerm, setSearchTerm] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [minSalary, setMinSalary] = useState('');
  const [maxSalary, setMaxSalary] = useState('');
  
  // Состояние для принудительного обновления таблицы
  const [tableKey, setTableKey] = useState(0);
  
  // Состояние для текущего пользователя (в реальном приложении получается из авторизации)
  const [currentUserRole, setCurrentUserRole] = useState<string>('user'); // 'admin', 'manager', 'user'
  const [currentUserDepartment, setCurrentUserDepartment] = useState<string>('IT');



  const columnHelper = createColumnHelper<DataRow>();

  // Компонент улучшенной автоподсказки
  const EnhancedAutocomplete = ({ 
    field, 
    value, 
    onSelect, 
    placeholder 
  }: { 
    field: string; 
    value: string; 
    onSelect: (value: string) => void; 
    placeholder: string; 
  }) => {
    const state = autocompleteStates[field];
    
    return (
      <div className="enhanced-autocomplete">
        <input
          type="text"
          value={state.searchTerm || value}
          onChange={(e) => handleAutocompleteSearch(field, e.target.value)}
          onFocus={() => handleAutocompleteToggle(field, true)}
          placeholder={placeholder}
          className="autocomplete-input"
        />
        
        {state.isOpen && (
          <div className="autocomplete-dropdown">
            {state.filteredOptions.length > 0 ? (
              state.filteredOptions.map((option) => (
                <div
                  key={option}
                  className="autocomplete-option"
                  onClick={() => onSelect(option)}
                >
                  {option}
                </div>
              ))
            ) : (
              <div className="autocomplete-no-results">
                Ничего не найдено
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Функции проверки прав доступа
  const canView = useCallback((employee: DataRow): boolean => {
    if (currentUserRole === 'admin') return true; // Админ видит всех
    if (currentUserRole === 'manager' && employee.department === currentUserDepartment) return true; // Менеджер видит свою группу
    if (currentUserRole === 'user' && employee.department === currentUserDepartment) return true; // Пользователь видит свою группу
    return false;
  }, [currentUserRole, currentUserDepartment]);

  const canEdit = useCallback((employee: DataRow): boolean => {
    return currentUserRole === 'admin' || 
           (currentUserRole === 'manager' && employee.department === currentUserDepartment);
  }, [currentUserRole, currentUserDepartment]);

  const canDelete = useCallback((employee: DataRow): boolean => {
    if (currentUserRole === 'admin') return true; // Админ может удалять всех
    if (currentUserRole === 'manager' && employee.department === currentUserDepartment && employee.status === 'Неактивен') return true; // Менеджер только неактивных из своей группы
    return false; // Пользователь ничего не может удалять
  }, [currentUserRole, currentUserDepartment]);

  // Функция для автоматического заполнения зависимых полей
  const updateDependentFields = useCallback((rowId: number, changedField: string, newValue: string) => {
    const dependentFieldList = dependentFields[changedField];
    if (!dependentFieldList) return;

    setRowData(prev => prev.map(row => {
      if (row.id === rowId) {
        const updatedRow = { ...row };
        
        // Автоматически заполняем зависимые поля
        if (changedField === 'department') {
          // При смене отдела сбрасываем должность и менеджера
          updatedRow.position = '';
          updatedRow.manager = '';
        } else if (changedField === 'position') {
          // При смене должности устанавливаем зарплату по умолчанию
          if (newValue === 'Разработчик') updatedRow.salary = 120000;
          else if (newValue === 'Менеджер') updatedRow.salary = 95000;
          else if (newValue === 'Аналитик') updatedRow.salary = 110000;
          else if (newValue === 'Дизайнер') updatedRow.salary = 85000;
          else updatedRow.salary = 70000;
        } else if (changedField === 'location') {
          // При смене локации сбрасываем менеджера
          updatedRow.manager = '';
        }
        
        return updatedRow;
      }
      return row;
    }));
  }, [dependentFields]);

  // Принудительно обновляем таблицу при изменении rowData
  useEffect(() => {
    setTableKey(prev => prev + 1);
  }, [rowData]);

  // Загрузка справочных данных
  const loadReferenceData = useCallback(async () => {
    try {
      const response = await fetch('/api/reference');
      if (!response.ok) throw new Error('Ошибка загрузки справочников');
      const data = await response.json();
      setReferenceData(data);
    } catch (error) {
      console.error('Error loading reference data:', error);
    }
  }, []);

  // Загрузка данных сотрудников
  const loadEmployees = useCallback(async () => {
    setLoading(true);
    setError(null);
    
    try {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        pageSize: pageSize.toString(),
        ...(sorting.length > 0 && { 
          sortBy: sorting[0].id, 
          sortOrder: sorting[0].desc ? 'desc' : 'asc' 
        }),
        ...(searchTerm && { search: searchTerm }),
        ...(departmentFilter && { department: departmentFilter }),
        ...(statusFilter && { status: statusFilter }),
        ...(minSalary && { minSalary }),
        ...(maxSalary && { maxSalary })
      });
      
      // Добавляем таймаут для fetch
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 секунд таймаут
      
      const response = await fetch(`/api/employees?${params}`, {
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Ошибка загрузки данных: ${response.status} ${response.statusText}`);
      }
      
      const data: ApiResponse = await response.json();
      
      setRowData(data.employees);
      setTotalPages(data.pagination.totalPages);
      setTotalRecords(data.pagination.total);
      
    } catch (error) {
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          setError('Превышено время ожидания ответа от сервера');
        } else {
          setError(error.message);
        }
      } else {
        setError('Неизвестная ошибка');
      }
    } finally {
      setLoading(false);
    }
  }, [currentPage, pageSize, sorting, searchTerm, departmentFilter, statusFilter, minSalary, maxSalary]);

  // Загрузка данных при изменении параметров
  useEffect(() => {
    loadReferenceData();
  }, [loadReferenceData]);

  useEffect(() => {
    loadEmployees();
  }, [loadEmployees, pageSize, currentPage]); // Добавляем pageSize и currentPage в зависимости



  // Обработчики
  const handleView = useCallback((data: DataRow) => {
    alert(`Просмотр сотрудника: ${data.name}\nEmail: ${data.email}\nДолжность: ${data.position}`);
  }, []);

  const handleDelete = useCallback(async (id: number) => {
    if (confirm('Вы уверены, что хотите удалить этого сотрудника?')) {
      try {
        const response = await fetch(`/api/employees?id=${id}`, { method: 'DELETE' });
        if (!response.ok) throw new Error('Ошибка удаления');
        
        // Перезагружаем данные
        await loadEmployees();
        alert('Сотрудник успешно удален');
      } catch (error) {
        console.error('Error deleting employee:', error);
        alert('Ошибка при удалении сотрудника');
      }
    }
  }, [loadEmployees]);

  const handleCellEdit = useCallback(async (rowId: number, columnId: string, value: string) => {
    // Валидация данных
    const errors: Record<string, string> = {};
    
    if (columnId === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      errors[`${rowId}-${columnId}`] = 'Неверный формат email';
    }
    
    if (columnId === 'salary' && value && (isNaN(Number(value)) || Number(value) < 0)) {
      errors[`${rowId}-${columnId}`] = 'Зарплата должна быть положительным числом';
    }
    
    if (columnId === 'startDate' && value && new Date(value) > new Date()) {
      errors[`${rowId}-${columnId}`] = 'Дата начала не может быть в будущем';
    }

    setValidationErrors(errors);

    // Если нет ошибок, обновляем данные
    if (Object.keys(errors).length === 0) {
      try {
        const employee = rowData.find(emp => emp.id === rowId);
        if (!employee) return;

        const response = await fetch('/api/employees', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...employee, [columnId]: value })
        });

        if (!response.ok) throw new Error('Ошибка обновления');
        
        // Обновляем зависимые поля
        updateDependentFields(rowId, columnId, value);
        
        // Перезагружаем данные
        await loadEmployees();
        setEditingCell(null);
      } catch (error) {
        console.error('Error updating employee:', error);
        alert('Ошибка при обновлении данных');
      }
    }
  }, [rowData, loadEmployees, updateDependentFields]);

  const handleAddRow = useCallback(async () => {
    if (newRow.name && newRow.email && newRow.department) {
      try {
        const response = await fetch('/api/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newRow)
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Ошибка добавления');
        }

        // Перезагружаем данные
        await loadEmployees();
        setNewRow({});
        setShowAddForm(false);
        alert('Сотрудник успешно добавлен');
      } catch (error) {
        console.error('Error adding employee:', error);
        alert(error instanceof Error ? error.message : 'Ошибка при добавлении');
      }
    } else {
      alert('Пожалуйста, заполните все обязательные поля (Имя, Email, Отдел).');
    }
  }, [newRow, loadEmployees]);

  const handleReset = useCallback(() => {
    setSorting([]);
    setColumnFilters([]);
    setRowSelection({});
    setValidationErrors({});
    setSearchTerm('');
    setDepartmentFilter('');
    setStatusFilter('');
    setMinSalary('');
    setMaxSalary('');
    setCurrentPage(1);
  }, []);



  // Обработчики пагинации
  const handlePageChange = useCallback((page: number) => {
    setCurrentPage(page);
  }, []);

  const handlePageSizeChange = useCallback((newPageSize: number) => {
    setPageSize(newPageSize);
    setCurrentPage(1); // Сбрасываем на первую страницу
  }, [pageSize, currentPage]);

  // Определение колонок
  const columns = useMemo(() => [
    // Колонка для чекбоксов
    columnHelper.display({
      id: 'select',
      header: ({ table }) => (
        <input
          type="checkbox"
          checked={table.getIsAllPageRowsSelected()}
          onChange={table.getToggleAllPageRowsSelectedHandler()}
          className="checkbox-input"
        />
      ),
      cell: ({ row }) => (
        <input
          type="checkbox"
          checked={row.getIsSelected()}
          onChange={row.getToggleSelectedHandler()}
          className="checkbox-input"
        />
      ),
      size: 50,
    }),
    
    // Основные колонки
    columnHelper.accessor('id', {
      header: 'ID',
      size: 80,
      enableSorting: true,
      enableColumnFilter: true,
    }),
    
    columnHelper.accessor('name', {
      header: 'Имя',
      size: 200,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ row, getValue }) => {
        const isEditing = editingCell?.rowId === row.original.id && editingCell?.columnId === 'name';
        const errorKey = `${row.original.id}-name`;
        const hasError = validationErrors[errorKey];
        
        return isEditing ? (
          <div>
            <input
              type="text"
              defaultValue={getValue()}
              className={`editable-input ${hasError ? 'error' : ''}`}
              onBlur={(e) => handleCellEdit(row.original.id, 'name', e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              autoFocus
            />
            {hasError && <div className="error-message">{hasError}</div>}
          </div>
        ) : (
          <span 
            onClick={() => {
              if (canEdit(row.original)) {
                setEditingCell({ rowId: row.original.id, columnId: 'name' });
              }
            }}
            style={{ cursor: canEdit(row.original) ? 'pointer' : 'default' }}
            className={canEdit(row.original) ? 'editable-cell' : 'readonly-cell'}
            title={canEdit(row.original) ? 'Нажмите для редактирования' : 'Только для просмотра'}
          >
            {getValue()}
          </span>
        );
      },
    }),
    
    columnHelper.accessor('email', {
      header: 'Email',
      size: 250,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ row, getValue }) => {
        const isEditing = editingCell?.rowId === row.original.id && editingCell?.columnId === 'email';
        const errorKey = `${row.original.id}-email`;
        const hasError = validationErrors[errorKey];
        
        return isEditing ? (
          <div>
            <input
              type="email"
              defaultValue={getValue()}
              className={`editable-input ${hasError ? 'error' : ''}`}
              onBlur={(e) => handleCellEdit(row.original.id, 'email', e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              autoFocus
            />
            {hasError && <div className="error-message">{hasError}</div>}
          </div>
        ) : (
          <span 
            onClick={() => {
              if (canEdit(row.original)) {
                setEditingCell({ rowId: row.original.id, columnId: 'email' });
              }
            }}
            style={{ cursor: canEdit(row.original) ? 'pointer' : 'default' }}
            className={canEdit(row.original) ? 'editable-cell' : 'readonly-cell'}
            title={canEdit(row.original) ? 'Нажмите для редактирования' : 'Только для просмотра'}
          >
            {getValue()}
          </span>
        );
      },
    }),
    
    columnHelper.accessor('department', {
      header: 'Отдел 🔗',
      size: 150,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ row, getValue }) => {
        const isEditing = editingCell?.rowId === row.original.id && editingCell?.columnId === 'department';
        const errorKey = `${row.original.id}-department`;
        const hasError = validationErrors[errorKey];
        
        return isEditing ? (
          <div>
            <select
              defaultValue={getValue()}
              className={`editable-select ${hasError ? 'error' : ''}`}
              onBlur={(e) => handleCellEdit(row.original.id, 'department', e.target.value)}
              autoFocus
            >
              {referenceData?.departments.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
            {hasError && <div className="error-message">{hasError}</div>}
          </div>
        ) : (
          <span 
            onClick={() => {
              if (canEdit(row.original)) {
                setEditingCell({ rowId: row.original.id, columnId: 'department' });
              }
            }}
            style={{ cursor: canEdit(row.original) ? 'pointer' : 'default' }}
            className={canEdit(row.original) ? 'editable-cell' : 'readonly-cell'}
            title={canEdit(row.original) ? 'Нажмите для редактирования' : 'Только для просмотра'}
          >
            {getValue()}
          </span>
        );
      },
    }),
    
    columnHelper.accessor('position', {
      header: 'Должность 🔗',
      size: 180,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ row, getValue }) => {
        const isEditing = editingCell?.rowId === row.original.id && editingCell?.columnId === 'position';
        const errorKey = `${row.original.id}-position`;
        const hasError = validationErrors[errorKey];
        
        return isEditing ? (
          <div>
            <select
              defaultValue={getValue()}
              className={`editable-select ${hasError ? 'error' : ''}`}
              onBlur={(e) => handleCellEdit(row.original.id, 'position', e.target.value)}
              autoFocus
            >
              {referenceData?.positions.map(pos => (
                <option key={pos} value={pos}>{pos}</option>
              ))}
            </select>
            {hasError && <div className="error-message">{hasError}</div>}
          </div>
        ) : (
          <span 
            onClick={() => {
              if (canEdit(row.original)) {
                setEditingCell({ rowId: row.original.id, columnId: 'position' });
              }
            }}
            style={{ cursor: canEdit(row.original) ? 'pointer' : 'default' }}
            className={canEdit(row.original) ? 'editable-cell' : 'readonly-cell'}
            title={canEdit(row.original) ? 'Нажмите для редактирования' : 'Только для просмотра'}
          >
            {getValue()}
          </span>
        );
      },
    }),
    
    columnHelper.accessor('salary', {
      header: 'Зарплата 🔗',
      size: 120,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ row, getValue }) => {
        const isEditing = editingCell?.rowId === row.original.id && editingCell?.columnId === 'salary';
        const errorKey = `${row.original.id}-salary`;
        const hasError = validationErrors[errorKey];
        
        return isEditing ? (
          <div>
            <input
              type="number"
              defaultValue={getValue()}
              className={`editable-input ${hasError ? 'error' : ''}`}
              onBlur={(e) => handleCellEdit(row.original.id, 'salary', e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              autoFocus
              min="0"
              step="1000"
            />
            {hasError && <div className="error-message">{hasError}</div>}
          </div>
        ) : (
          <span 
            onClick={() => {
              if (canEdit(row.original)) {
                setEditingCell({ rowId: row.original.id, columnId: 'salary' });
              }
            }}
            style={{ cursor: canEdit(row.original) ? 'pointer' : 'default' }}
            className={canEdit(row.original) ? 'editable-cell' : 'readonly-cell'}
            title={canEdit(row.original) ? 'Нажмите для редактирования' : 'Только для просмотра'}
          >
            {getValue().toLocaleString()} ₽
          </span>
        );
      },
    }),
    
    columnHelper.accessor('status', {
      header: 'Статус',
      size: 120,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ row, getValue }) => {
        const isEditing = editingCell?.rowId === row.original.id && editingCell?.columnId === 'status';
        const errorKey = `${row.original.id}-status`;
        const hasError = validationErrors[errorKey];
        
        return isEditing ? (
          <div>
            <select
              defaultValue={getValue()}
              className={`editable-select ${hasError ? 'error' : ''}`}
              onBlur={(e) => handleCellEdit(row.original.id, 'status', e.target.value)}
              autoFocus
            >
              <option value="Активен">Активен</option>
              <option value="Неактивен">Неактивен</option>
            </select>
            {hasError && <div className="error-message">{hasError}</div>}
          </div>
        ) : (
          <span 
            onClick={() => {
              if (canEdit(row.original)) {
                setEditingCell({ rowId: row.original.id, columnId: 'status' });
              }
            }}
            style={{ cursor: canEdit(row.original) ? 'pointer' : 'default' }}
            className={canEdit(row.original) ? 'editable-cell' : 'readonly-cell'}
            title={canEdit(row.original) ? 'Нажмите для редактирования' : 'Только для просмотра'}
          >
            {getValue()}
          </span>
        );
      },
    }),
    
    columnHelper.accessor('startDate', {
      header: 'Дата начала',
      size: 130,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ row, getValue }) => {
        const isEditing = editingCell?.rowId === row.original.id && editingCell?.columnId === 'startDate';
        const errorKey = `${row.original.id}-startDate`;
        const hasError = validationErrors[errorKey];
        
        return isEditing ? (
          <div>
            <input
              type="date"
              defaultValue={getValue()}
              className={`editable-input ${hasError ? 'error' : ''}`}
              onBlur={(e) => handleCellEdit(row.original.id, 'startDate', e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              autoFocus
              max={new Date().toISOString().split('T')[0]}
            />
            {hasError && <div className="error-message">{hasError}</div>}
          </div>
        ) : (
          <span 
            onClick={() => {
              if (canEdit(row.original)) {
                setEditingCell({ rowId: row.original.id, columnId: 'startDate' });
              }
            }}
            style={{ cursor: canEdit(row.original) ? 'pointer' : 'default' }}
            className={canEdit(row.original) ? 'editable-cell' : 'readonly-cell'}
            title={canEdit(row.original) ? 'Нажмите для редактирования' : 'Только для просмотра'}
          >
            {getValue()}
          </span>
        );
      },
    }),
    
    columnHelper.accessor('manager', {
      header: 'Менеджер 🔗',
      size: 180,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ row, getValue }) => {
        const isEditing = editingCell?.rowId === row.original.id && editingCell?.columnId === 'manager';
        const errorKey = `${row.original.id}-manager`;
        const hasError = validationErrors[errorKey];
        
        return isEditing ? (
          <div>
            <select
              defaultValue={getValue()}
              className={`editable-select ${hasError ? 'error' : ''}`}
              onBlur={(e) => handleCellEdit(row.original.id, 'manager', e.target.value)}
              autoFocus
            >
              {referenceData?.managers.map(manager => (
                <option key={manager} value={manager}>{manager}</option>
              ))}
            </select>
            {hasError && <div className="error-message">{hasError}</div>}
          </div>
        ) : (
          <span 
            onClick={() => {
              if (canEdit(row.original)) {
                setEditingCell({ rowId: row.original.id, columnId: 'manager' });
              }
            }}
            style={{ cursor: canEdit(row.original) ? 'pointer' : 'default' }}
            className={canEdit(row.original) ? 'editable-cell' : 'readonly-cell'}
            title={canEdit(row.original) ? 'Нажмите для редактирования' : 'Только для просмотра'}
          >
            {getValue()}
          </span>
        );
      },
    }),
    
    columnHelper.accessor('location', {
      header: 'Локация 🔗',
      size: 150,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ row, getValue }) => {
        const isEditing = editingCell?.rowId === row.original.id && editingCell?.columnId === 'location';
        const errorKey = `${row.original.id}-location`;
        const hasError = validationErrors[errorKey];
        
        return isEditing ? (
          <div>
            <select
              defaultValue={getValue()}
              className={`editable-select ${hasError ? 'error' : ''}`}
              onBlur={(e) => handleCellEdit(row.original.id, 'location', e.target.value)}
              autoFocus
            >
              {referenceData?.locations.map(location => (
                <option key={location} value={location}>{location}</option>
              ))}
            </select>
            {hasError && <div className="error-message">{hasError}</div>}
          </div>
        ) : (
          <span 
            onClick={() => {
              if (canEdit(row.original)) {
                setEditingCell({ rowId: row.original.id, columnId: 'location' });
              }
            }}
            style={{ cursor: canEdit(row.original) ? 'pointer' : 'default' }}
            className={canEdit(row.original) ? 'editable-cell' : 'readonly-cell'}
            title={canEdit(row.original) ? 'Нажмите для редактирования' : 'Только для просмотра'}
          >
            {getValue()}
          </span>
        );
      },
    }),
    
    // Колонка роли (только для просмотра)
    columnHelper.accessor('role', {
      header: 'Роль',
      size: 100,
      enableSorting: true,
      enableColumnFilter: true,
      cell: ({ getValue }) => {
        const role = getValue();
        const roleLabels: Record<string, string> = {
          'admin': 'Админ',
          'manager': 'Менеджер',
          'user': 'Пользователь'
        };
        return <span>{roleLabels[role] || role}</span>;
      },
    }),
    
    // Колонка действий
    columnHelper.display({
      id: 'actions',
      header: 'Действия',
      size: 150,
      cell: ({ row }) => {
        const employee = row.original;
        const canViewEmployee = canView(employee);
        const canEditEmployee = canEdit(employee);
        const canDeleteEmployee = canDelete(employee);
        
        return (
          <div className="actions-cell">
            {canViewEmployee ? (
              <button 
                className="action-btn view-btn"
                onClick={() => handleView(employee)}
                title="Просмотр"
              >
                👁️
              </button>
            ) : (
              <button 
                className="action-btn view-btn disabled"
                title={`Нет прав на просмотр (${currentUserRole === 'user' ? 'только свой отдел' : 'не ваш отдел'})`}
                disabled
              >
                👁️
              </button>
            )}
            
            {canEditEmployee ? (
              <button 
                className="action-btn edit-btn"
                onClick={() => setEditingCell({ rowId: employee.id, columnId: 'name' })}
                title="Редактировать"
              >
                ✏️
              </button>
            ) : (
              <button 
                className="action-btn edit-btn disabled"
                title={`Нет прав на редактирование (${currentUserRole === 'user' ? 'только просмотр' : 'не ваш отдел'})`}
                disabled
              >
                ✏️
              </button>
            )}
            
            {canDeleteEmployee ? (
              <button 
                className="action-btn delete-btn"
                onClick={() => handleDelete(employee.id)}
                title="Удалить"
              >
                🗑️
              </button>
            ) : (
              <button 
                className="action-btn delete-btn disabled"
                title={`Нет прав на удаление (${currentUserRole === 'user' ? 'только просмотр' : currentUserRole === 'manager' ? 'только неактивных из вашего отдела' : 'не ваш отдел'})`}
                disabled
              >
                🗑️
              </button>
              )}
          </div>
        );
      },
    }),
  ], [editingCell, validationErrors, handleCellEdit, handleView, handleDelete, referenceData, rowData, canView, canEdit, canDelete]);

  // Создание таблицы
  const table = useReactTable({
    data: rowData,
    columns,
    filterFns: {
      customFilter,
    },
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
    },
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const selectedRows = table.getFilteredSelectedRowModel().rows;

  // Переопределяем handleFillColumn с доступом к table
  const handleFillColumn = useCallback((field: string) => {
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    if (selectedRows.length > 0) {
      const firstValue = selectedRows[0].original[field as keyof DataRow];
      
      // Меняем значение только у ВЫБРАННЫХ строк
      setRowData(prev => prev.map(row => {
        // Проверяем, выбрана ли эта строка
        const isSelected = selectedRows.some(selectedRow => selectedRow.original.id === row.id);
        
        if (isSelected) {
          // Если строка выбрана - обновляем поле
          return { ...row, [field]: firstValue };
        } else {
          // Если строка НЕ выбрана - оставляем как есть
          return row;
        }
      }));
      
      // Показываем уведомление
      const fieldNames: Record<string, string> = {
        'department': 'отдел',
        'location': 'локацию'
      };
      alert(`Обновлено ${selectedRows.length} строк: ${fieldNames[field] || field} установлен в "${firstValue}"`);
    }
  }, [table]);

  // Обработчик поиска
  const handleSearch = useCallback(() => {
    setCurrentPage(1); // Сбрасываем на первую страницу при поиске
  }, []);

  // Состояние для улучшенных автоподсказок
  const [autocompleteStates, setAutocompleteStates] = useState<Record<string, { isOpen: boolean; searchTerm: string; filteredOptions: string[] }>>({
    department: { isOpen: false, searchTerm: '', filteredOptions: [] },
    position: { isOpen: false, searchTerm: '', filteredOptions: [] },
    manager: { isOpen: false, searchTerm: '', filteredOptions: [] },
    location: { isOpen: false, searchTerm: '', filteredOptions: [] }
  });

  // Функция для фильтрации опций автоподсказки
  const filterAutocompleteOptions = useCallback((field: string, searchTerm: string) => {
    if (!referenceData) return [];
    
    const options = referenceData[field as keyof ReferenceData] || [];
    if (!searchTerm) return options;
    
    return options.filter(option => 
      option.toLowerCase().includes(searchTerm.toLowerCase())
    );
  }, [referenceData]);

  // Обработчик открытия/закрытия автоподсказки
  const handleAutocompleteToggle = useCallback((field: string, isOpen: boolean) => {
    setAutocompleteStates(prev => ({
      ...prev,
      [field]: {
        ...prev[field],
        isOpen,
        searchTerm: '',
        filteredOptions: isOpen ? (referenceData?.[field as keyof ReferenceData] || []) : []
      }
    }));
  }, [referenceData]);

  // Обработчик поиска в автоподсказке
  const handleAutocompleteSearch = useCallback((field: string, searchTerm: string) => {
    const filteredOptions = filterAutocompleteOptions(field, searchTerm);
    setAutocompleteStates(prev => ({
      ...prev,
      [field]: {
        ...prev[field],
        searchTerm,
        filteredOptions
      }
    }));
  }, [filterAutocompleteOptions]);

  // Обработчик выбора опции из автоподсказки
  const handleAutocompleteSelect = useCallback((field: string, value: string, rowId?: number, columnId?: string) => {
    if (rowId && columnId) {
      // Редактирование ячейки
      handleCellEdit(rowId, columnId, value);
    } else {
      // Форма добавления
      setNewRow(prev => ({ ...prev, [field]: value }));
    }
    
    // Закрываем автоподсказку
    handleAutocompleteToggle(field, false);
  }, [handleCellEdit, handleAutocompleteToggle]);

  if (loading && rowData.length === 0) {
    return (
      <div className="container">
        <div className="loading-container">
          <div className="loading-spinner"></div>
          <p>Загрузка данных...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container">
        <div className="error-container">
          <h2>Ошибка загрузки данных</h2>
          <p>{error}</p>
          <button className="btn primary-btn" onClick={loadEmployees}>
            Попробовать снова
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      <h1>Управление сотрудниками</h1>
      
      {/* Информация о данных */}
      <div style={{ background: '#f0f0f0', padding: '10px', marginBottom: '20px', borderRadius: '4px' }}>
        <strong>Всего сотрудников:</strong> {totalRecords}
        <br />
        <strong>Страница:</strong> {currentPage} из {totalPages}
        <br />
        <strong>Выбрано строк:</strong> {selectedRows.length}
        <br />
        <strong>Роль:</strong> 
        <select 
          value={currentUserRole} 
          onChange={(e) => setCurrentUserRole(e.target.value)}
          style={{ marginLeft: '10px', padding: '2px 5px' }}
        >
          <option value="user">Пользователь</option>
          <option value="manager">Менеджер</option>
          <option value="admin">Администратор</option>
        </select>
        <strong style={{ marginLeft: '20px' }}>Отдел:</strong>
        <select 
          value={currentUserDepartment} 
          onChange={(e) => setCurrentUserDepartment(e.target.value)}
          style={{ marginLeft: '10px', padding: '2px 5px' }}
        >
          {referenceData?.departments.map(dept => (
            <option key={dept} value={dept}>{dept}</option>
          ))}
        </select>
      </div>
      
      {/* Панель управления */}
      <div className="control-panel">
        <button 
          className="btn primary-btn"
          onClick={() => setShowAddForm(!showAddForm)}
        >
          {showAddForm ? 'Отмена' : 'Добавить сотрудника'}
        </button>
        
        <button 
          className="btn secondary-btn"
          onClick={handleReset}
        >
          Сбросить фильтры и сортировку
        </button>
        
        {selectedRows.length > 0 && (
          <div className="selected-actions">
            <span>Выбрано: {selectedRows.length}</span>
            
            {currentUserRole === 'admin' ? (
              <>
                <button 
                  className="btn fill-btn"
                  onClick={() => handleFillColumn('department')}
                  title="Заполнить отдел у выбранных сотрудников (только для администраторов)"
                >
                  Заполнить отдел
                </button>
                <button 
                  className="btn fill-btn"
                  onClick={() => handleFillColumn('location')}
                  title="Заполнить локацию у выбранных сотрудников (только для администраторов)"
                >
                  Заполнить локацию
                </button>
              </>
            ) : (
              <span style={{ color: '#7f8c8d', fontSize: '14px', fontStyle: 'italic' }}>
                Функция массового заполнения доступна только администраторам
              </span>
            )}
          </div>
        )}
      </div>

      {/* Форма добавления */}
      {showAddForm && (
        <div className="add-form">
          <h3>Добавить нового сотрудника</h3>
          <div className="form-row">
            <input
              type="text"
              placeholder="Имя *"
              value={newRow.name || ''}
              onChange={(e) => setNewRow(prev => ({ ...prev, name: e.target.value }))}
              className="form-input"
            />
            <input
              type="email"
              placeholder="Email *"
              value={newRow.email || ''}
              onChange={(e) => setNewRow(prev => ({ ...prev, email: e.target.value }))}
              className="form-input"
            />
            <select
              value={newRow.department || ''}
              onChange={(e) => setNewRow(prev => ({ ...prev, department: e.target.value }))}
              className="form-input"
            >
              <option value="">Выберите отдел *</option>
              {referenceData?.departments.map(dept => (
                <option key={dept} value={dept}>{dept}</option>
              ))}
            </select>
            <select
              value={newRow.position || ''}
              onChange={(e) => setNewRow(prev => ({ ...prev, position: e.target.value }))}
              className="form-input"
            >
              <option value="">Выберите должность</option>
              {referenceData?.positions.map(pos => (
                <option key={pos} value={pos}>{pos}</option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Зарплата"
              value={newRow.salary || ''}
              onChange={(e) => setNewRow(prev => ({ ...prev, salary: Number(e.target.value) }))}
              className="form-input"
              min="0"
              step="1000"
            />
            <button 
              className="btn primary-btn"
              onClick={handleAddRow}
            >
              Добавить
            </button>
          </div>
        </div>
      )}

      {/* Расширенные фильтры */}
      <div className="filters-panel">
        <div className="filter-item">
          <label>Поиск:</label>
          <input
            type="text"
            placeholder="Поиск по имени, email, должности..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="filter-input"
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
          />
        </div>
        
        <div className="filter-item">
          <label>Отдел:</label>
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="filter-type-select"
          >
            <option value="">Все отделы</option>
            {referenceData?.departments.map(dept => (
              <option key={dept} value={dept}>{dept}</option>
            ))}
          </select>
        </div>
        
        <div className="filter-item">
          <label>Статус:</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="filter-type-select"
          >
            <option value="">Все статусы</option>
            <option value="Активен">Активен</option>
            <option value="Неактивен">Неактивен</option>
          </select>
        </div>
        
        <div className="filter-item">
          <label>Зарплата от:</label>
          <input
            type="number"
            placeholder="Мин. зарплата"
            value={minSalary}
            onChange={(e) => setMinSalary(e.target.value)}
            className="filter-input"
            min="0"
          />
        </div>
        
        <div className="filter-item">
          <label>Зарплата до:</label>
          <input
            type="number"
            placeholder="Макс. зарплата"
            value={maxSalary}
            onChange={(e) => setMaxSalary(e.target.value)}
            className="filter-input"
            min="0"
          />
        </div>
        
        <button className="btn primary-btn" onClick={handleSearch}>
          Применить фильтры
        </button>
      </div>

      {/* Управление видимостью колонок */}
      <div className="column-visibility">
        <h4>Видимость колонок:</h4>
        {table.getAllLeafColumns()
          .filter(column => column.getCanHide())
          .map(column => (
            <label key={column.id} className="visibility-item">
              <input
                type="checkbox"
                checked={column.getIsVisible()}
                onChange={column.getToggleVisibilityHandler()}
              />
              {typeof column.columnDef.header === 'string' ? column.columnDef.header : 'Колонка'}
            </label>
          ))}
      </div>

      {/* Информация о зависимых полях */}
        {/* <div className="dependent-fields-info" style={{ background: '#e8f5e8', padding: '15px', marginBottom: '20px', borderRadius: '4px' }}>
            <h4>🔗 Зависимые поля:</h4>
            <ul style={{ margin: '10px 0', paddingLeft: '20px' }}>
            <li><strong>Отдел</strong> → влияет на <strong>Должность</strong> и <strong>Менеджера</strong></li>
            <li><strong>Должность</strong> → влияет на <strong>Зарплату</strong></li>
            <li><strong>Локация</strong> → влияет на <strong>Менеджера</strong></li>
            </ul>
            <p style={{ margin: '5px 0', fontSize: '14px', color: '#666' }}>
            При изменении этих полей автоматически обновляются связанные значения
            </p>
        </div> */}

        {/* Информация о правах доступа */}
        {/* <div className="access-info" style={{ background: '#fff3cd', padding: '15px', marginBottom: '20px', borderRadius: '4px', border: '1px solid #ffeaa7' }}>
            <h4>🔐 Права доступа по ролям:</h4>
            <ul style={{ margin: '10px 0', paddingLeft: '20px' }}>
            <li><strong>👑 Администратор</strong> - полный доступ ко всем данным, может изменять и удалять всех сотрудников</li>
            <li><strong>👔 Менеджер</strong> - просмотр и редактирование сотрудников своего отдела, удаление только неактивных</li>
            <li><strong>👤 Пользователь</strong> - только просмотр сотрудников своего отдела, никаких изменений</li>
            </ul>
            <p style={{ margin: '5px 0', fontSize: '14px', color: '#856404' }}>
            Текущая роль: <strong>{currentUserRole === 'admin' ? '👑 Администратор' : currentUserRole === 'manager' ? '👔 Менеджер' : '👤 Пользователь'}</strong>
            </p>
            <p style={{ margin: '5px 0', fontSize: '12px', color: '#856404', fontStyle: 'italic' }}>
            💡 Смените роль выше, чтобы протестировать разные уровни доступа
            </p>
        </div>

        <div className="autocomplete-info" style={{ background: '#e3f2fd', padding: '15px', marginBottom: '20px', borderRadius: '4px', border: '1px solid #bbdefb' }}>
            <h4>🔍 Автоподсказки (пункт 13):</h4>
            <ul style={{ margin: '10px 0', paddingLeft: '20px' }}>
            <li><strong>Выпадающие списки</strong> для полей: Отдел, Должность, Менеджер, Локация</li>
            <li><strong>Поиск в списках</strong> - введите текст для фильтрации опций</li>
            <li><strong>Автозаполнение</strong> при редактировании и добавлении сотрудников</li>
            <li><strong>Справочные данные</strong> загружаются с сервера</li>
            </ul>
            <p style={{ margin: '5px 0', fontSize: '14px', color: '#1976d2' }}>
            💡 Попробуйте: нажмите на поле &quot;Отдел&quot; или &quot;Должность&quot; и начните вводить текст
            </p>
        </div> */}

      {/* Таблица */}
      <div className="table-container">
        {loading && (
          <div className="table-loading">
            <div className="loading-spinner"></div>
            <span>Обновление данных...</span>
          </div>
        )}
        
        <table className="data-table" key={`table-${tableKey}-${rowData.length}-${currentPage}`}>
          <thead>
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map(header => (
                  <th
                    key={header.id}
                    style={{ width: header.getSize() }}
                    className={header.column.getCanSort() ? 'sortable' : ''}
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                    {{
                      asc: ' 🔼',
                      desc: ' 🔽',
                    }[header.column.getIsSorted() as string] ?? null}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row, rowIndex) => (
              <tr 
                key={row.id}
                className={rowIndex % 2 === 0 ? 'even-row' : 'odd-row'}
                style={{ background: row.getIsSelected() ? '#e3f2fd' : undefined }}
              >
                {row.getVisibleCells().map(cell => (
                  <td key={cell.id}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Пагинация */}
      <div className="pagination-panel">
        <div className="pagination-info">
          <span>
            Страница {currentPage} из {totalPages}
          </span>
          <span>
            Показано {rowData.length} из {totalRecords} результатов
          </span>
        </div>
        
        <div className="pagination-controls">
          <button
            className="btn secondary-btn"
            onClick={() => handlePageChange(1)}
            disabled={currentPage === 1}
          >
            {'<<'}
          </button>
          <button
            className="btn secondary-btn"
            onClick={() => handlePageChange(currentPage - 1)}
            disabled={currentPage === 1}
          >
            {'<'}
          </button>
          
          {/* Номера страниц */}
          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
            let pageNum;
            if (totalPages <= 5) {
              pageNum = i + 1;
            } else if (currentPage <= 3) {
              pageNum = i + 1;
            } else if (currentPage >= totalPages - 2) {
              pageNum = totalPages - 4 + i;
            } else {
              pageNum = currentPage - 2 + i;
            }
            
            return (
              <button
                key={pageNum}
                className={`btn ${currentPage === pageNum ? 'primary-btn' : 'secondary-btn'}`}
                onClick={() => handlePageChange(pageNum)}
              >
                {pageNum}
              </button>
            );
          })}
          
          <button
            className="btn secondary-btn"
            onClick={() => handlePageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
          >
            {'>'}
          </button>
          <button
            className="btn secondary-btn"
            onClick={() => handlePageChange(totalPages)}
            disabled={currentPage === totalPages}
          >
            {'>>'}
          </button>
        </div>
        
        <div className="page-size-selector">
          <span>Строк на странице:</span>
          <select
            value={pageSize}
            onChange={e => handlePageSizeChange(Number(e.target.value))}
            className="page-size-select"
          >
            {[10, 25, 50, 100, 250, 500].map(size => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
