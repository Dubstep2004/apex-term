<div align="center">

<img src="build/icon.png" width="140" alt="APEX Term">

# APEX Term

**SSH · SFTP · Telnet · RDP · туннели · веб-панели — всё в одном окне**

Удобный клиент для управления серверами и VPN-нодами под Windows. Привычный интерфейс в духе MobaXterm, полностью на русском.

[![Release](https://img.shields.io/github/v/release/Dubstep2004/apex-term?style=for-the-badge&color=4aa3ff&label=%D0%B2%D0%B5%D1%80%D1%81%D0%B8%D1%8F)](https://github.com/Dubstep2004/apex-term/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/Dubstep2004/apex-term/total?style=for-the-badge&color=2fbf71&label=%D1%81%D0%BA%D0%B0%D1%87%D0%B8%D0%B2%D0%B0%D0%BD%D0%B8%D0%B9)](https://github.com/Dubstep2004/apex-term/releases)
[![Build](https://img.shields.io/github/actions/workflow/status/Dubstep2004/apex-term/release.yml?style=for-the-badge&label=%D1%81%D0%B1%D0%BE%D1%80%D0%BA%D0%B0)](https://github.com/Dubstep2004/apex-term/actions)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D6?style=for-the-badge&logo=windows&logoColor=white)
[![License](https://img.shields.io/badge/%D0%BB%D0%B8%D1%86%D0%B5%D0%BD%D0%B7%D0%B8%D1%8F-MIT-8f6bff?style=for-the-badge)](LICENSE)

### [⬇️ Скачать последнюю версию](https://github.com/Dubstep2004/apex-term/releases/latest)

<img src="docs/screenshots/update.png" width="900" alt="APEX Term — терминал, мониторинг и плашка обновления">

</div>

---

## ✨ Возможности

<table>
<tr>
<td width="50%" valign="top">

### 🖥️ Сессии и терминал
- Папки сессий, цвета, заметки, перетаскивание мышкой
- Вкладки, **сплит экрана**, **МультиВвод** — одна команда сразу на все ноды
- Поиск по сессиям прямо в строке быстрого подключения
- Копирование выделением, вставка правой кнопкой — как в MobaXterm
- Своя тема и шрифт для каждой сессии
- Команда, которая выполняется сразу после входа

</td>
<td width="50%" valign="top">

### 🔌 Типы подключений
- **SSH** — пароль или ключ (Ed25519, RSA, OpenSSH)
- **SFTP** — файлы сервера, редактор конфигов, drag & drop
- **Telnet** — для роутеров и старого железа
- **RDP** — удалённый рабочий стол Windows
- **Браузер** — веб-панели нод прямо во вкладке
- **Jump host** — вход через промежуточный сервер

</td>
</tr>
<tr>
<td valign="top">

### 📊 Мониторинг сервера
Строка состояния, как у MobaXterm: хост, **CPU с графиком**, RAM, скорость отдачи и загрузки, аптайм, пользователь, занятость диска.

</td>
<td valign="top">

### 🔀 SSH-туннели
Проброс портов в пару кликов: панель, которая слушает только `127.0.0.1` на ноде, открывается у вас локально — **без открытия порта наружу**. Автозапуск при старте.

</td>
</tr>
<tr>
<td valign="top">

### 🔒 Безопасность
- **Мастер-пароль** на вход в программу
- Пароли серверов: **AES-256-GCM** + шифрование Windows (DPAPI)
- Защита от подбора, автоблокировка, блокировка при сворачивании
- Проверка ключа сервера — подмена сразу заметна

</td>
<td valign="top">

### 🧰 Инструменты и обновления
- Генератор SSH-ключей
- Проверка порта (22, 443, 2053…)
- Генератор паролей
- Быстрые команды — свои кнопки
- **Импорт сессий из MobaXterm** в один клик
- Проверка обновлений на GitHub и плашка **«Вышла новая версия»** — обновление в один клик

</td>
</tr>
</table>

## 📸 Скриншоты

<div align="center">

| Главное окно | Файлы SFTP |
|:---:|:---:|
| <img src="docs/screenshots/main.png" width="440"> | <img src="docs/screenshots/sftp.png" width="440"> |
| **Настройки сессии** | **SSH-туннели** |
| <img src="docs/screenshots/session.png" width="440"> | <img src="docs/screenshots/tunnels.png" width="440"> |
| **Вход через jump host** | **Что нового** |
| <img src="docs/screenshots/jump.png" width="440"> | <img src="docs/screenshots/whatsnew.png" width="440"> |
| **Генератор SSH-ключей** | **Блокировка** |
| <img src="docs/screenshots/keygen.png" width="440"> | <img src="docs/screenshots/lock.png" width="440"> |
| **Сплит и МультиВвод** | **Обновления с GitHub** |
| <img src="docs/screenshots/split.png" width="440"> | <img src="docs/screenshots/settings.png" width="440"> |

</div>

## ⬇️ Установка

1. Откройте [**Releases**](https://github.com/Dubstep2004/apex-term/releases/latest) и скачайте `APEX-Term-Setup-x.y.z.exe`.
2. Запустите установщик: выберите папку — ярлыки на рабочем столе и в меню «Пуск» создадутся сами.
3. Если появится синее окно SmartScreen: **Подробнее → Выполнить в любом случае** (у программы нет платной цифровой подписи).

<details open>
<summary><b>Как выглядит установка</b></summary>
<br>
<div align="center">

| 1. Лицензия | 2. Для кого установить | 3. Папка |
|:---:|:---:|:---:|
| <img src="docs/installer/1-licenziya.png" width="290"> | <img src="docs/installer/2-dlya-kogo.png" width="290"> | <img src="docs/installer/3-papka.png" width="290"> |
| **4. Установка** | **5. Готово** | **6. Первый запуск** |
| <img src="docs/installer/4-ustanovka.png" width="290"> | <img src="docs/installer/5-gotovo.png" width="290"> | <img src="docs/installer/6-zapusk-v-windows.png" width="290"> |

</div>
</details>

### Перенос сессий из MobaXterm
В MobaXterm: правый клик по **User sessions → Export sessions** → сохраните `.mxtsessions`.
В APEX Term: кнопка **Импорт** → выберите файл. Папки и названия перенесутся, пароли программа спросит при первом входе.

## ⌨️ Горячие клавиши

| Клавиши | Действие |
|---|---|
| `Ctrl + Shift + T` | Новая сессия |
| `Ctrl + Tab` | Следующая вкладка |
| `Ctrl + Shift + W` | Закрыть вкладку |
| `Ctrl + L` | Заблокировать программу |
| `Ctrl + колесо мыши` | Размер шрифта |
| `R` в закрытой вкладке | Переподключиться |
| `F11` | Полный экран |

## 🏷️ История версий

Список изменений с цветными метками — в программе (**Настройки → Что нового**) и в каждом [релизе](https://github.com/Dubstep2004/apex-term/releases):

![НОВОЕ](https://img.shields.io/badge/%D0%9D%D0%9E%D0%92%D0%9E%D0%95-2fbf71?style=flat-square)
![УЛУЧШЕНО](https://img.shields.io/badge/%D0%A3%D0%9B%D0%A3%D0%A7%D0%A8%D0%95%D0%9D%D0%9E-4aa3ff?style=flat-square)
![ИСПРАВЛЕНО](https://img.shields.io/badge/%D0%98%D0%A1%D0%9F%D0%A0%D0%90%D0%92%D0%9B%D0%95%D0%9D%D0%9E-f29a2e?style=flat-square)
![БЕЗОПАСНОСТЬ](https://img.shields.io/badge/%D0%91%D0%95%D0%97%D0%9E%D0%9F%D0%90%D0%A1%D0%9D%D0%9E%D0%A1%D0%A2%D0%AC-e5484d?style=flat-square)

<details>
<summary><b>Для разработчика: как выпустить новую версию</b></summary>

1. Добавьте версию наверх `src/changelog.js` (метки `new`, `imp`, `fix`, `sec`).
2. Поднимите `version` в `package.json`, сделайте коммит.
3. Запустите `npm run release` (или просто отправьте коммит в `main`).
4. GitHub Actions соберёт установщик на Windows и опубликует релиз с описанием и цветными метками. Программа у пользователей сама сообщит о новой версии.

Предпросмотр описания релиза: `npm run notes`.
Локальная сборка: `npm ci && npm run dist`.

</details>

## 🛡️ Конфиденциальность

Сессии, пароли и ключи хранятся **только на вашем компьютере** (`%APPDATA%\APEX Term`). Программа подключается только к вашим серверам и к GitHub — чтобы проверить обновления (можно отключить в настройках).

---

<div align="center">

Сделано с ❤️ для тех, кто держит свои ноды под контролем · [MIT](LICENSE)

</div>
