# 🚀 Деплой на Vercel

## 📋 Предварительные требования

1. **GitHub аккаунт** - для хостинга кода
2. **Vercel аккаунт** - для деплоя (можно создать через GitHub)

## 🔧 Пошаговый деплой

### Шаг 1: Подготовка проекта

```bash
# Убедитесь, что проект собирается
npm run build

# Если есть ошибки - исправьте их
npm run lint
```

### Шаг 2: Создание Git репозитория

```bash
# Инициализируем Git
git init

# Добавляем все файлы
git add .

# Первый коммит
git commit -m "Initial commit: Employee table with full functionality"

# Создаем ветку main
git branch -M main
```

### Шаг 3: Создание репозитория на GitHub

1. Перейдите на [github.com](https://github.com)
2. Нажмите "New repository"
3. Назовите репозиторий (например: `employee-table`)
4. Оставьте его публичным
5. НЕ создавайте README, .gitignore или license
6. Нажмите "Create repository"

### Шаг 4: Подключение к GitHub

```bash
# Добавляем удаленный репозиторий
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git

# Пушим код
git push -u origin main
```

### Шаг 5: Деплой на Vercel

1. Перейдите на [vercel.com](https://vercel.com)
2. Нажмите "Continue with GitHub"
3. Авторизуйтесь через GitHub
4. Нажмите "New Project"
5. Выберите ваш репозиторий
6. Нажмите "Import"

### Шаг 6: Настройка проекта

**Framework Preset:** Next.js (должен определиться автоматически)

**Build Command:** `npm run build` (по умолчанию)

**Output Directory:** `.next` (по умолчанию)

**Install Command:** `npm install` (по умолчанию)

**Root Directory:** `./` (по умолчанию)

### Шаг 7: Деплой

1. Нажмите "Deploy"
2. Дождитесь завершения сборки (обычно 2-5 минут)
3. Получите URL вашего приложения

## 🌐 Результат

После успешного деплоя вы получите:
- **Production URL**: `https://your-project.vercel.app`
- **Preview URLs**: для каждого коммита
- **Automatic deployments**: при каждом push в main ветку

## 🔄 Обновления

Для обновления приложения:

```bash
# Вносите изменения в код
# Коммитите изменения
git add .
git commit -m "Update: description of changes"
git push origin main

# Vercel автоматически задеплоит обновления
```

## 🚨 Возможные проблемы

### 1. Ошибка сборки
- Проверьте логи в Vercel Dashboard
- Убедитесь, что `npm run build` работает локально

### 2. API не работает
- Проверьте, что API маршруты находятся в `app/api/`
- Убедитесь, что нет ошибок в коде

### 3. Стили не применяются
- Проверьте, что CSS файл подключен
- Убедитесь, что нет конфликтов с другими стилями

## 📱 Проверка работы

После деплоя проверьте:

1. ✅ Главная страница загружается
2. ✅ Таблица отображается корректно
3. ✅ API работает (`/api/employees`, `/api/reference`)
4. ✅ Все функции работают (сортировка, фильтрация, пагинация)
5. ✅ Стили применяются правильно

## 🎉 Готово!

Ваша таблица сотрудников теперь доступна в интернете на Vercel!

---

**Удачного деплоя! 🚀**
