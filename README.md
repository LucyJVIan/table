# Таблица сотрудников с полным функционалом

Полнофункциональная таблица сотрудников, построенная на Next.js 15 и React Table (TanStack Table) с серверной пагинацией, сортировкой, фильтрацией и ролевым доступом.

## 🚀 Возможности

### ✅ Реализованные функции (14/14)

1. **Зебра-подход** - Строки таблицы различимы между собой
2. **Сортировка** - По каждому столбцу (по возрастанию/убыванию)
3. **Фильтрация** - По каждому столбцу с правилами: содержит, не содержит, начинается с, заканчивается на, пустой, не пустой, равен, не равен
4. **Пагинация** - По 10, 25, 50, 100, 250, 500 элементов на странице
5. **Добавление** - Возможность добавления новых сотрудников
6. **Сброс** - Кнопка сброса сортировки и фильтрации
7. **Оптимизация** - Максимальное количество данных на одном экране
8. **Ролевой доступ** - Просмотр, редактирование и удаление в зависимости от роли пользователя
9. **Множественный выбор** - Чекбоксы для выбора строк
10. **Заполнение по аналогии** - Заполнение данных в столбце по значению первой выбранной строки
11. **Скрытие колонок** - Временное скрытие/показ колонок
12. **Валидация** - Проверка данных на бэкенде
13. **Автоподсказки** - Выпадающие списки для полей
14. **Зависимые поля** - Автоматическое обновление связанных полей

## 📁 Структура проекта

```
table/
├── app/
│   ├── api/
│   │   ├── employees/
│   │   │   └── route.ts          # API для CRUD операций с сотрудниками
│   │   └── reference/
│   │       └── route.ts          # API для справочных данных
│   ├── page.tsx                  # Основной компонент таблицы
│   ├── page.css                  # Стили таблицы
│   └── layout.tsx                # Корневой layout
├── data/
│   └── employees.json            # База данных сотрудников
├── package.json                  # Зависимости
└── README.md                     # Эта документация
```

## 🛠️ Технологии

- **Frontend**: Next.js 15, React 18, TypeScript
- **Таблица**: @tanstack/react-table (React Table)
- **Стили**: CSS (без Tailwind)
- **API**: Next.js API Routes
- **Данные**: JSON файл (имитация базы данных)

## 📦 Установка зависимостей

```bash
npm install @tanstack/react-table
```

## 🔧 Настройка

### 1. Создание структуры файлов

Скопируйте следующие файлы в ваш проект:

- `app/page.tsx` → ваш компонент таблицы
- `app/page.css` → стили таблицы
- `app/api/employees/route.ts` → API для сотрудников
- `app/api/reference/route.ts` → API для справочников
- `data/employees.json` → база данных

### 2. Настройка типов

Убедитесь, что у вас есть следующие TypeScript интерфейсы:

```typescript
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
  role: string;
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
```

### 3. Настройка API маршрутов

Создайте API маршруты в вашем Next.js проекте:

- `/api/employees` - для CRUD операций с сотрудниками
- `/api/reference` - для получения справочных данных

## 📊 Использование компонента

### Базовое использование

```tsx
import EmployeeTable from './components/EmployeeTable';

export default function Home() {
  return (
    <div>
      <h1>Управление сотрудниками</h1>
      <EmployeeTable />
    </div>
  );
}
```

### С кастомными настройками

```tsx
import EmployeeTable from './components/EmployeeTable';

export default function Home() {
  return (
    <div>
      <h1>Моя таблица</h1>
      <EmployeeTable 
        initialPageSize={25}
        defaultRole="manager"
        defaultDepartment="IT"
      />
    </div>
  );
}
```

## 🔐 Ролевая система

### Роли пользователей

- **admin** - Полный доступ ко всем данным
- **manager** - Доступ к данным своего отдела
- **user** - Ограниченный доступ к данным своего отдела

### Права доступа

```typescript
const canView = (employee: DataRow): boolean => {
  if (currentUserRole === 'admin') return true;
  if (currentUserRole === 'manager' && employee.department === currentUserDepartment) return true;
  if (currentUserRole === 'user' && employee.department === currentUserDepartment) return true;
  return false;
};

const canEdit = (employee: DataRow): boolean => {
  if (currentUserRole === 'admin') return true;
  if (currentUserRole === 'manager' && employee.department === currentUserDepartment) return true;
  return false;
};

const canDelete = (employee: DataRow): boolean => {
  if (currentUserRole === 'admin') return true;
  if (currentUserRole === 'manager' && employee.department === currentUserDepartment && employee.status === 'Неактивен') return true;
  return false;
};
```

## 🔗 Зависимые поля

Система автоматически обновляет связанные поля:

- **Отдел** → влияет на **Должность** и **Менеджера**
- **Должность** → влияет на **Зарплату**
- **Локация** → влияет на **Менеджера**

## 📝 API Endpoints

### GET /api/employees

Получение списка сотрудников с пагинацией, сортировкой и фильтрацией.

**Параметры:**
- `page` - номер страницы (по умолчанию: 1)
- `pageSize` - размер страницы (по умолчанию: 10)
- `sortBy` - поле для сортировки (по умолчанию: id)
- `sortOrder` - порядок сортировки: asc/desc (по умолчанию: asc)
- `search` - поиск по имени, email, должности, отделу
- `department` - фильтр по отделу
- `status` - фильтр по статусу
- `minSalary` - минимальная зарплата
- `maxSalary` - максимальная зарплата

**Пример:**
```
GET /api/employees?page=1&pageSize=25&sortBy=salary&sortOrder=desc
```

### POST /api/employees

Добавление нового сотрудника.

**Тело запроса:**
```json
{
  "name": "Иван Петров",
  "email": "ivan@company.com",
  "department": "IT",
  "position": "Разработчик",
  "salary": 120000,
  "status": "Активен",
  "startDate": "2024-01-15",
  "manager": "Анна Сидорова",
  "location": "Москва",
  "role": "user"
}
```

### PUT /api/employees

Обновление существующего сотрудника.

**Тело запроса:** Полный объект сотрудника с обновленными полями.

### DELETE /api/employees

Удаление сотрудника по ID.

**Параметры:**
- `id` - ID сотрудника

**Пример:**
```
DELETE /api/employees?id=30
```

### GET /api/reference

Получение справочных данных для выпадающих списков.

**Возвращает:**
```json
{
  "departments": ["IT", "HR", "Финансы", "Маркетинг", "Продажи"],
  "positions": ["Разработчик", "Менеджер", "Аналитик", ...],
  "managers": ["Анна Сидорова", "Петр Козлов", ...],
  "locations": ["Москва", "Санкт-Петербург", "Казань", ...]
}
```

## 🎨 Кастомизация стилей

Основные CSS классы для стилизации:

```css
.data-table          /* Основная таблица */
.control-panel       /* Панель управления */
.filters-panel       /* Панель фильтров */
.pagination-panel    /* Панель пагинации */
.column-visibility   /* Управление видимостью колонок */
.add-form            /* Форма добавления */
.action-btn          /* Кнопки действий */
```

## 🔧 Адаптация под ваш проект

### 1. Изменение структуры данных

Отредактируйте интерфейс `DataRow` под ваши нужды:

```typescript
interface DataRow {
  id: number;
  name: string;
  email: string;
  // Добавьте ваши поля
  customField: string;
}
```

### 2. Изменение справочников

Обновите `data/employees.json` под ваши данные:

```json
{
  "employees": [...],
  "departments": ["Ваш отдел 1", "Ваш отдел 2"],
  "positions": ["Ваша должность 1", "Ваша должность 2"],
  "managers": ["Ваш менеджер 1", "Ваш менеджер 2"],
  "locations": ["Ваша локация 1", "Ваша локация 2"]
}
```

### 3. Изменение ролевой системы

Настройте функции `canView`, `canEdit`, `canDelete` под вашу логику авторизации.

### 4. Интеграция с реальной БД

Замените чтение из JSON файла на запросы к вашей базе данных в API маршрутах.

## 🚨 Возможные проблемы и решения

### 1. Ошибка "Module not found: @tanstack/react-table"

```bash
npm install @tanstack/react-table
```

### 2. TypeScript ошибки

Убедитесь, что у вас установлен TypeScript и настроены правильные типы.

### 3. Проблемы с пагинацией

Проверьте, что API возвращает правильную структуру данных с полем `pagination`.

### 4. Стили не применяются

Убедитесь, что CSS файл подключен к компоненту.

## 📱 Адаптивность

Таблица адаптирована для работы на различных устройствах:

- **Desktop** - Полный функционал
- **Tablet** - Адаптированные размеры колонок
- **Mobile** - Вертикальная прокрутка

## 🔄 Обновления и поддержка

Для обновления компонента:

1. Скачайте последнюю версию
2. Сравните изменения с вашей версией
3. Примените необходимые обновления
4. Протестируйте функциональность

## 📞 Поддержка

При возникновении проблем:

1. Проверьте консоль браузера на наличие ошибок
2. Убедитесь, что все зависимости установлены
3. Проверьте правильность настройки API маршрутов
4. Сравните вашу конфигурацию с примером

## 📄 Лицензия

MIT License - свободное использование в коммерческих и некоммерческих проектах.

---

**Удачного использования таблицы! 🎉**
