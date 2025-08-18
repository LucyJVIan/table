import { NextRequest, NextResponse } from 'next/server';
import { promises as fs } from 'fs';
import path from 'path';

// Путь к JSON файлу
const dataFilePath = path.join(process.cwd(), 'data', 'employees.json');

// Функция для чтения данных из JSON файла
async function readEmployeesData() {
  try {
    const fileContent = await fs.readFile(dataFilePath, 'utf-8');
    return JSON.parse(fileContent);
  } catch (error) {
    console.error('Error reading employees data:', error);
    throw new Error('Ошибка чтения данных');
  }
}

// Функция для записи данных в JSON файл
async function writeEmployeesData(data: { employees: Array<{ id: number; [key: string]: string | number }> }) {
  try {
    await fs.writeFile(dataFilePath, JSON.stringify(data, null, 2), 'utf-8');
  } catch (error) {
    console.error('Error writing employees data:', error);
    throw new Error('Ошибка записи данных');
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    
    // Читаем актуальные данные из файла
    const employeesData = await readEmployeesData();
    
    // Параметры пагинации
    const page = parseInt(searchParams.get('page') || '1');
    const pageSize = parseInt(searchParams.get('pageSize') || '10');
    
    // Параметры сортировки
    const sortBy = searchParams.get('sortBy') || 'id';
    const sortOrder = searchParams.get('sortOrder') || 'asc';
    
    // Параметры фильтрации
    const search = searchParams.get('search') || '';
    const department = searchParams.get('department') || '';
    const status = searchParams.get('status') || '';
    const minSalary = searchParams.get('minSalary') || '';
    const maxSalary = searchParams.get('maxSalary') || '';
    
    let filteredEmployees = [...employeesData.employees];
    
    // Применяем фильтры
    if (search) {
      filteredEmployees = filteredEmployees.filter(emp => 
        emp.name.toLowerCase().includes(search.toLowerCase()) ||
        emp.email.toLowerCase().includes(search.toLowerCase()) ||
        emp.position.toLowerCase().includes(search.toLowerCase()) ||
        emp.department.toLowerCase().includes(search.toLowerCase())
      );
    }
    
    if (department) {
      filteredEmployees = filteredEmployees.filter(emp => emp.department === department);
    }
    
    if (status) {
      filteredEmployees = filteredEmployees.filter(emp => emp.status === status);
    }
    
    if (minSalary) {
      filteredEmployees = filteredEmployees.filter(emp => emp.salary >= parseInt(minSalary));
    }
    
    if (maxSalary) {
      filteredEmployees = filteredEmployees.filter(emp => emp.salary <= parseInt(maxSalary));
    }
    
    // Применяем сортировку
    filteredEmployees.sort((a, b) => {
      let aValue = a[sortBy as keyof typeof a];
      let bValue = b[sortBy as keyof typeof b];
      
      // Для строк
      if (typeof aValue === 'string' && typeof bValue === 'string') {
        aValue = aValue.toLowerCase();
        bValue = bValue.toLowerCase();
      }
      
      // Проверяем, что значения не undefined
      if (aValue === undefined || bValue === undefined) return 0;
      
      if (aValue < bValue) return sortOrder === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });
    
    // Вычисляем пагинацию
    const total = filteredEmployees.length;
    const totalPages = Math.ceil(total / pageSize);
    const startIndex = (page - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    
    // Получаем данные для текущей страницы
    const paginatedEmployees = filteredEmployees.slice(startIndex, endIndex);
    
    // Имитируем задержку сети
    await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 200));
    
    return NextResponse.json({
      employees: paginatedEmployees,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      },
      filters: {
        search,
        department,
        status,
        minSalary,
        maxSalary
      },
      sort: {
        sortBy,
        sortOrder
      }
    });
    
  } catch (error) {
    console.error('Error fetching employees:', error);
    return NextResponse.json(
      { error: 'Ошибка при получении данных' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    // Валидация данных
    if (!body.name || !body.email || !body.department) {
      return NextResponse.json(
        { error: 'Необходимо заполнить обязательные поля: имя, email, отдел' },
        { status: 400 }
      );
    }
    
    // Проверка email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(body.email)) {
      return NextResponse.json(
        { error: 'Неверный формат email' },
        { status: 400 }
      );
    }
    
    // Проверка зарплаты
    if (body.salary && (isNaN(body.salary) || body.salary < 0)) {
      return NextResponse.json(
        { error: 'Зарплата должна быть положительным числом' },
        { status: 400 }
      );
    }
    
    // Проверка даты
    if (body.startDate && new Date(body.startDate) > new Date()) {
      return NextResponse.json(
        { error: 'Дата начала не может быть в будущем' },
        { status: 400 }
      );
    }
    
    // Читаем текущие данные
    const employeesData = await readEmployeesData();
    
    // Создаем нового сотрудника
    const newEmployee = {
      id: Math.max(...employeesData.employees.map((emp: { id: number }) => emp.id)) + 1,
      name: body.name,
      email: body.email,
      department: body.department,
      position: body.position || '',
      salary: body.salary || 0,
      status: body.status || 'Активен',
      startDate: body.startDate || new Date().toISOString().split('T')[0],
      manager: body.manager || '',
      location: body.location || '',
      role: body.role || 'user'
    };
    
    // Добавляем в массив
    employeesData.employees.push(newEmployee);
    
    // Записываем обновленные данные в файл
    await writeEmployeesData(employeesData);
    
    // Имитируем задержку сети
    await new Promise(resolve => setTimeout(resolve, 200 + Math.random() * 300));
    
    return NextResponse.json({
      message: 'Сотрудник успешно добавлен',
      employee: newEmployee
    });
    
  } catch (error) {
    console.error('Error adding employee:', error);
    return NextResponse.json(
      { error: 'Ошибка при добавлении сотрудника' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json();
    
    if (!body.id) {
      return NextResponse.json(
        { error: 'ID сотрудника обязателен' },
        { status: 400 }
      );
    }
    
    // Валидация данных
    if (body.email) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(body.email)) {
        return NextResponse.json(
          { error: 'Неверный формат email' },
          { status: 400 }
        );
      }
    }
    
    if (body.salary && (isNaN(body.salary) || body.salary < 0)) {
      return NextResponse.json(
        { error: 'Зарплата должна быть положительным числом' },
        { status: 400 }
      );
    }
    
    if (body.startDate && new Date(body.startDate) > new Date()) {
      return NextResponse.json(
        { error: 'Дата начала не может быть в будущем' },
        { status: 400 }
      );
    }
    
    // Читаем текущие данные
    const employeesData = await readEmployeesData();
    
    // Находим сотрудника для обновления
    const employeeIndex = employeesData.employees.findIndex((emp: { id: number }) => emp.id === body.id);
    if (employeeIndex === -1) {
      return NextResponse.json(
        { error: 'Сотрудник не найден' },
        { status: 404 }
      );
    }
    
    // Обновляем данные сотрудника
    employeesData.employees[employeeIndex] = {
      ...employeesData.employees[employeeIndex],
      ...body
    };
    
    // Записываем обновленные данные в файл
    await writeEmployeesData(employeesData);
    
    // Имитируем задержку сети
    await new Promise(resolve => setTimeout(resolve, 150 + Math.random() * 200));
    
    return NextResponse.json({
      message: 'Данные сотрудника успешно обновлены',
      employee: employeesData.employees[employeeIndex]
    });
    
  } catch (error) {
    console.error('Error updating employee:', error);
    return NextResponse.json(
      { error: 'Ошибка при обновлении данных сотрудника' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    
    if (!id) {
      return NextResponse.json(
        { error: 'ID сотрудника обязателен' },
        { status: 400 }
      );
    }
    
    const employeeId = parseInt(id);
    
    // Читаем текущие данные
    const employeesData = await readEmployeesData();
    
    // Находим сотрудника для удаления
    const employeeIndex = employeesData.employees.findIndex((emp: { id: number }) => emp.id === employeeId);
    if (employeeIndex === -1) {
      return NextResponse.json(
        { error: 'Сотрудник не найден' },
        { status: 404 }
      );
    }
    
    // Удаляем сотрудника
    employeesData.employees.splice(employeeIndex, 1);
    
    // Записываем обновленные данные в файл
    await writeEmployeesData(employeesData);
    
    // Имитируем задержку сети
    await new Promise(resolve => setTimeout(resolve, 100 + Math.random() * 150));
    
    return NextResponse.json({
      message: 'Сотрудник успешно удален',
      id: employeeId
    });
    
  } catch (error) {
    console.error('Error deleting employee:', error);
    return NextResponse.json(
      { error: 'Ошибка при удалении сотрудника' },
      { status: 500 }
    );
  }
}
