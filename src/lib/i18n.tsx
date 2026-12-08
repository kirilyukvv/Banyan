"use client";

import { useSyncExternalStore } from "react";
import { describeDate, describeDateInFull } from "./dates";
import type { FuzzyDate, Locale, Person } from "./types";

const en = {
  appName: "Banyan",
  timeline: "Timeline",
  people: "People",
  search: "Search by name",
  columnName: "Name",
  columnCity: "City",
  columnFix: "To fix",
  issuesAll: "Everyone",
  issuesMistake: "Mistakes",
  issuesMissing: "Not filled in",
  issuesSuggestion: "Suggestions",
  issuesFilter: "Show people",
  issuesNone: "Nothing to fix here",
  fixPerson: "Fix",
  fixPersonNamed: "Fix: {name}",
  issue_deathBeforeBirth: "The death date is before the birth date",
  issue_bornBeforeParent: "Born before their parent {name}",
  issue_parentTooYoung: "The parent {name} was only {age} at this birth",
  issue_bornAfterParentDeath: "Born after the death of their parent {name}",
  issue_tooOld: "An age of {age} is unlikely: check the dates",
  issue_tooManyParents: "More than two biological parents",
  issue_noName: "No given name",
  issue_noSurname: "No surname",
  issue_noGender: "Gender is not set",
  issue_noBirth: "No birth date",
  issue_noDeath: "No death date",
  issue_noRelatives: "Not connected to anyone",
  issue_addPatronymic: "Add the patronymic: {value}",
  issue_checkPatronymic:
    "The father is {name}, so the patronymic would be {value}",
  issue_oneParent: "Only one parent is recorded",
  issue_possibleDuplicate: "Another person has the same name and birth year",
  nothingFound: "No one found",
  born: "Born",
  died: "Died",
  nee: "née",
  parents: "Parents",
  partners: "Partners",
  children: "Children",
  siblings: "Siblings",
  formerPartners: "Former partners",
  markSeparated: "Divorced or separated from {name}",
  undoSeparated: "Together with {name} again",
  separationTitle: "Divorce or separation",
  separationIntro:
    "{a} and {b} will be shown as former partners. Their children stay linked to both.",
  separationYear: "Year",
  separationYearHint: "Leave empty if the year is not known.",
  childrenWith: "Children with {name}",
  childrenOther: "Other children",
  notes: "Notes",
  unknown: "unknown",
  about: "about",
  dateOldStyle: "{date} O.S.",
  dateNewStyle: "{date} New Style",
  dateBefore: "before {date}",
  dateAfter: "after {date}",
  dateBetween: "between {from} and {to}",
  dateFrom: "from {date}",
  dateUntil: "until {date}",
  dateFromUntil: "from {from} to {to}",
  estimated: "Position on the timeline is estimated from relatives.",
  close: "Close",
  worldEvents: "World events",
  worldEventsShow: "Show world events",
  worldEventsHide: "Hide world events",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  resetView: "Reset view",
  today: "today",
  chartLabel: "Family timeline. Drag to pan, scroll or pinch to zoom.",
  language: "Language",
  view: "View",
  theme: "Theme",
  themeLight: "Light",
  themeDark: "Dark",
  themeSystem: "System",
  loading: "Loading…",
  signInTitle: "Sign in to Banyan",
  signUpTitle: "Create an account",
  signInIntro:
    "Keep your family tree in one place and build it with relatives.",
  email: "Email",
  password: "Password",
  passwordHint: "At least 6 characters.",
  signIn: "Sign in",
  signUp: "Create account",
  toSignUp: "No account yet? Create one",
  toSignIn: "Already have an account? Sign in",
  checkEmailTitle: "Confirm your email",
  checkEmail:
    "We sent a link to {email}. Open it to finish creating your account.",
  authFailed: "Could not sign in",
  wrongCredentials: "The email or password is not right.",
  emailNotConfirmed: "Confirm your email first: open the link we sent you.",
  withGoogle: "Continue with Google",
  orDivider: "or",
  privacy: "Privacy",
  viewSample: "Look at a sample family",
  sampleBanner: "This is a sample family. Nothing here is saved.",
  leaveSample: "Back to sign-in",
  signOut: "Sign out",
  account: "Account",
  trees: "Trees",
  newTree: "New tree",
  treeName: "Tree name",
  treeNamePlaceholder: "The Orlov family",
  createTree: "Create tree",
  firstTreeTitle: "Start your family tree",
  firstTreeIntro:
    "Give the tree a name. You can add relatives and invite family later.",
  noPeopleTitle: "No people yet",
  noPeopleIntro: "Start with yourself or the oldest relative you know.",
  noPeopleViewer: "Nobody has been added to this tree yet.",
  addPerson: "Add person",
  photos: "Photos",
  photoAdd: "Add photos",
  photoOpen: "Open photo {n}",
  photoOf: "Photo of {name}",
  photoDelete: "Delete photo",
  photoUnreadable: "This file is not a picture the browser can read.",
  photoUnreadableNamed: "{file} is not a picture the browser can read.",
  avatarUse: "Use as profile photo",
  avatarRemove: "Remove profile photo",
  avatarTitle: "Profile photo",
  avatarIntro:
    "Drag the picture to place the face in the circle, and use the slider to zoom.",
  avatarArea: "The picture. Arrow keys move it; plus and minus zoom.",
  avatarZoom: "Zoom",
  editPerson: "Edit",
  editPersonTitle: "Edit person",
  addRelative: "Add relative",
  addParent: "Parent",
  addPartner: "Partner",
  addChild: "Child",
  addSibling: "Sibling",
  siblingNeedsParent: "Add a parent first",
  newParentOf: "Parent of {name}",
  newPartnerOf: "Partner of {name}",
  newChildOf: "Child of {name}",
  newSiblingOf: "Sibling of {name}",
  who: "Who",
  newPersonOption: "A new person",
  otherParent: "Other parent",
  noOtherParent: "Not known",
  partnershipYear: "Year they got together",
  givenName: "Given name",
  patronymic: "Patronymic",
  surname: "Surname",
  maidenName: "Maiden name",
  gender: "Gender",
  genderFemale: "Female",
  genderMale: "Male",
  genderUnknown: "Not specified",
  birthDate: "Birth date",
  deathDate: "Death date",
  day: "Day",
  month: "Month",
  year: "Year",
  dateHint:
    "Day, month and year. The month and year (04.1962) or the year alone (1962) are enough.",
  dateSource:
    "The source says “{date}”. A new date replaces this record.",
  datePlaceholder: "DD.MM.YYYY",
  pickDate: "Open the calendar",
  approximate: "The date is approximate",
  birthPlace: "Birth place",
  isLiving: "Living",
  notesPlaceholder: "Where they lived, what they did…",
  save: "Save",
  saving: "Saving…",
  cancel: "Cancel",
  deletePerson: "Delete person",
  deleteTitle: "Delete {name}?",
  deleteIntro:
    "The person and their links to relatives are removed from the tree. This cannot be undone.",
  delete: "Delete",
  removeLink: "Remove the link to {name}",
  linkRemoved: "Link removed",
  saved: "Saved",
  personDeleted: "Person deleted",
  errorNameRequired: "Enter a given name or a surname.",
  errorYear: "Enter a year with four digits, not in the future.",
  errorMonth: "The month is a number from 1 to 12.",
  errorDay: "That day does not exist in that month.",
  errorDayNeedsMonth: "Enter the month too, or leave the day empty.",
  errorDateNeedsYear: "Enter the year.",
  errorDateFormat: "Write the date as day.month.year, for example 16.04.1962.",
  errorDeathBeforeBirth: "The death date is before the birth date.",
  errorTreeName: "Enter a name for the tree.",
  somethingWrong: "Something went wrong",
  loadFailed: "Could not load the tree",
  retry: "Try again",
  viewerNote: "You can view this tree but not change it.",
  unnamed: "Unnamed",
  map: "Map",
  residence: "City of residence",
  residenceHint:
    "Where they live, or lived. Type at least two letters and pick a city.",
  residenceSearch: "Search for a city",
  residenceNone:
    "No city found. Check the spelling or try a larger town nearby.",
  residenceFailed: "City search is not available right now.",
  residenceClear: "Remove the city",
  family: "Family",
  familyColor: "Color of the {name} family",
  colorNumber: "Color {n}",
  livesIn: "Lives in",
  livedIn: "Lived in",
  mapEmptyTitle: "No cities yet",
  mapEmptyIntro:
    "Open a person, choose Edit and set their city of residence. They will appear here.",
  mapEmptyViewer: "Nobody in this tree has a city of residence yet.",
  mapLabel: "Map of the cities where relatives live",
  mapPeopleHere: "{n} people",
  mapWithoutCity: "Without a city: {n}",
  mapCities: "Cities",
  share: "Share the tree",
  shareTitle: "Share “{tree}”",
  shareIntro:
    "Send a link to a relative. They open it, sign in, and the tree appears in their list.",
  shareNewLink: "New invite link",
  shareCreate: "Create link",
  shareEditorHint: "Whoever opens this link can add and change people.",
  shareViewerHint: "Whoever opens this link can look, but not change anything.",
  shareLinks: "Invite links",
  shareLink: "Invite link",
  shareLinkNote: "{role} · works until {date}",
  shareCopy: "Copy",
  shareCopied: "Link copied",
  shareDeleteLink: "Delete this link",
  sharePeople: "People with access",
  shareNobody: "Only you so far.",
  shareRoleOf: "Access of {email}",
  shareRemove: "Remove {email}",
  roleViewer: "Can view",
  roleEditor: "Can edit",
  roleOwner: "Owner",
  inviteAccepted: "You now have access to “{tree}”",
  inviteFailed: "This invite link no longer works. Ask for a new one.",
  inviteSignIn:
    "Sign in or create an account to open the tree you were invited to.",
  importData: "Import data",
  exportData: "Export data",
  exportFileName: "family-tree",
  menu: "Menu",
  importIntro:
    "Add people from a file to “{tree}”. People already in the tree are kept, and the import does not look for duplicates.",
  importChoose: "File",
  importFormats: "Supported files",
  importGedcom:
    "The standard family tree file. Ancestry, MyHeritage, FamilySearch, Gramps and most other programs can export it.",
  importCsv:
    "A table with one person per row, made in Excel or Google Sheets. The first row names the columns.",
  importJson:
    "Banyan's own format: three lists of people, parents and partnerships.",
  importColumns: "Columns",
  importSample: "Download a sample",
  importFound: "Found in the file",
  importPeople: "People",
  importParentLinks: "Parent links",
  importPartnerships: "Partnerships",
  importWarnBadDates: "Dates not understood and left empty: {n}",
  importWarnUnknownRefs:
    "Links to a person missing from the file, skipped: {n}",
  importWarnDuplicateIds: "Rows repeating an earlier id, skipped: {n}",
  importErrorEmpty: "The file is empty.",
  importErrorUnreadable:
    "The file could not be read. Check that it is a GEDCOM, CSV or JSON file.",
  importErrorNoHeader:
    "The first row has to name the columns, with at least given_name or surname.",
  importErrorNoPeople: "There are no people in the file.",
  importErrorTooMany:
    "The file has more than {n} people, which is too many for one import.",
  importFailed: "Could not read the file",
  importRun: "Import {n} people",
  importing: "Importing…",
  importDone: "Imported {n} people",
  importFromFile: "Import from a file",
};

const ru: typeof en = {
  appName: "Banyan",
  timeline: "Хронология",
  people: "Люди",
  search: "Поиск по имени",
  columnName: "Имя",
  columnCity: "Город",
  columnFix: "Что исправить",
  issuesAll: "Все",
  issuesMistake: "Ошибки",
  issuesMissing: "Не заполнено",
  issuesSuggestion: "Подсказки",
  issuesFilter: "Показать людей",
  issuesNone: "Здесь нечего исправлять",
  fixPerson: "Исправить",
  fixPersonNamed: "Исправить: {name}",
  issue_deathBeforeBirth: "Дата смерти раньше даты рождения",
  issue_bornBeforeParent: "Год рождения раньше, чем у родителя ({name})",
  issue_parentTooYoung: "Родителю ({name}) было всего {age} на момент рождения",
  issue_bornAfterParentDeath: "Год рождения позже смерти родителя ({name})",
  issue_tooOld: "Возраст {age} маловероятен: проверьте даты",
  issue_tooManyParents: "Больше двух биологических родителей",
  issue_noName: "Нет имени",
  issue_noSurname: "Нет фамилии",
  issue_noGender: "Не указан пол",
  issue_noBirth: "Нет даты рождения",
  issue_noDeath: "Нет даты смерти",
  issue_noRelatives: "Нет связей с другими людьми",
  issue_addPatronymic: "Добавьте отчество: {value}",
  issue_checkPatronymic: "Отец — {name}, поэтому отчество должно быть {value}",
  issue_oneParent: "Указан только один родитель",
  issue_possibleDuplicate:
    "Есть другой человек с таким же именем и годом рождения",
  nothingFound: "Никого не найдено",
  born: "Рождение",
  died: "Смерть",
  nee: "урожд.",
  parents: "Родители",
  partners: "Супруги",
  children: "Дети",
  siblings: "Братья и сёстры",
  formerPartners: "Бывшие супруги",
  markSeparated: "Развод или расставание: {name}",
  undoSeparated: "Снова вместе: {name}",
  separationTitle: "Развод или расставание",
  separationIntro:
    "{a} и {b} будут показаны как бывшие супруги. Дети останутся связаны с обоими.",
  separationYear: "Год",
  separationYearHint: "Оставьте пустым, если год неизвестен.",
  childrenWith: "Дети: {name}",
  childrenOther: "Другие дети",
  notes: "Заметки",
  unknown: "неизвестно",
  about: "около",
  // The space inside the abbreviation does not break across lines.
  dateOldStyle: "{date} ст.\u00a0ст.",
  dateNewStyle: "{date} по новому стилю",
  dateBefore: "до {date}",
  dateAfter: "после {date}",
  dateBetween: "между {from} и {to}",
  dateFrom: "с {date}",
  dateUntil: "по {date}",
  dateFromUntil: "с {from} по {to}",
  estimated: "Положение на шкале времени оценено по родственникам.",
  close: "Закрыть",
  worldEvents: "Мировые события",
  worldEventsShow: "Показать мировые события",
  worldEventsHide: "Скрыть мировые события",
  zoomIn: "Приблизить",
  zoomOut: "Отдалить",
  resetView: "Сбросить вид",
  today: "сегодня",
  chartLabel:
    "Семейная хронология. Перетаскивайте для прокрутки, колесо или щипок для масштаба.",
  language: "Язык",
  view: "Вид",
  theme: "Тема",
  themeLight: "Светлая",
  themeDark: "Тёмная",
  themeSystem: "Как в системе",
  loading: "Загрузка…",
  signInTitle: "Вход в Banyan",
  signUpTitle: "Создать аккаунт",
  signInIntro:
    "Храните семейное древо в одном месте и собирайте его вместе с родными.",
  email: "Эл. почта",
  password: "Пароль",
  passwordHint: "Не меньше 6 символов.",
  signIn: "Войти",
  signUp: "Создать аккаунт",
  toSignUp: "Нет аккаунта? Создать",
  toSignIn: "Уже есть аккаунт? Войти",
  checkEmailTitle: "Подтвердите почту",
  checkEmail:
    "Мы отправили ссылку на {email}. Откройте её, чтобы завершить создание аккаунта.",
  authFailed: "Не удалось войти",
  wrongCredentials: "Неверная почта или пароль.",
  emailNotConfirmed: "Сначала подтвердите почту: откройте ссылку из письма.",
  withGoogle: "Продолжить с Google",
  orDivider: "или",
  privacy: "Конфиденциальность",
  viewSample: "Посмотреть пример семьи",
  sampleBanner: "Это пример семьи. Здесь ничего не сохраняется.",
  leaveSample: "Назад ко входу",
  signOut: "Выйти",
  account: "Аккаунт",
  trees: "Древа",
  newTree: "Новое древо",
  treeName: "Название древа",
  treeNamePlaceholder: "Семья Орловых",
  createTree: "Создать древо",
  firstTreeTitle: "Начните семейное древо",
  firstTreeIntro:
    "Дайте древу название. Добавить родных и пригласить семью можно позже.",
  noPeopleTitle: "Пока никого нет",
  noPeopleIntro:
    "Начните с себя или с самого старшего родственника, которого знаете.",
  noPeopleViewer: "В это древо пока никого не добавили.",
  addPerson: "Добавить человека",
  photos: "Фотографии",
  photoAdd: "Добавить фото",
  photoOpen: "Открыть фото {n}",
  photoOf: "Фото: {name}",
  photoDelete: "Удалить фото",
  photoUnreadable: "Браузер не может прочитать этот файл как изображение.",
  photoUnreadableNamed:
    "{file}: браузер не может прочитать этот файл как изображение.",
  avatarUse: "Сделать фото профиля",
  avatarRemove: "Убрать фото профиля",
  avatarTitle: "Фото профиля",
  avatarIntro:
    "Перетащите снимок, чтобы лицо попало в круг; ползунок меняет масштаб.",
  avatarArea: "Снимок. Стрелки двигают его; плюс и минус меняют масштаб.",
  avatarZoom: "Масштаб",
  editPerson: "Изменить",
  editPersonTitle: "Изменить данные",
  addRelative: "Добавить родственника",
  addParent: "Родитель",
  addPartner: "Супруг(а)",
  addChild: "Ребёнок",
  addSibling: "Брат или сестра",
  siblingNeedsParent: "Сначала добавьте родителя",
  newParentOf: "Родитель: {name}",
  newPartnerOf: "Супруг(а): {name}",
  newChildOf: "Ребёнок: {name}",
  newSiblingOf: "Брат или сестра: {name}",
  who: "Кто",
  newPersonOption: "Новый человек",
  otherParent: "Второй родитель",
  noOtherParent: "Неизвестен",
  partnershipYear: "Год начала отношений",
  givenName: "Имя",
  patronymic: "Отчество",
  surname: "Фамилия",
  maidenName: "Девичья фамилия",
  gender: "Пол",
  genderFemale: "Женский",
  genderMale: "Мужской",
  genderUnknown: "Не указан",
  birthDate: "Дата рождения",
  deathDate: "Дата смерти",
  day: "День",
  month: "Месяц",
  year: "Год",
  dateHint:
    "День, месяц и год. Достаточно месяца и года (04.1962) или одного года (1962).",
  dateSource:
    "В источнике записано «{date}». Новая дата заменит эту запись.",
  datePlaceholder: "ДД.ММ.ГГГГ",
  pickDate: "Открыть календарь",
  approximate: "Дата приблизительная",
  birthPlace: "Место рождения",
  isLiving: "Жив(а)",
  notesPlaceholder: "Где жил(а), чем занимался(ась)…",
  save: "Сохранить",
  saving: "Сохранение…",
  cancel: "Отмена",
  deletePerson: "Удалить человека",
  deleteTitle: "Удалить: {name}?",
  deleteIntro:
    "Человек и его связи с родственниками будут удалены из древа. Это нельзя отменить.",
  delete: "Удалить",
  removeLink: "Убрать связь: {name}",
  linkRemoved: "Связь убрана",
  saved: "Сохранено",
  personDeleted: "Человек удалён",
  errorNameRequired: "Введите имя или фамилию.",
  errorYear: "Введите год из четырёх цифр, не в будущем.",
  errorMonth: "Месяц — число от 1 до 12.",
  errorDay: "В этом месяце нет такого дня.",
  errorDayNeedsMonth: "Укажите и месяц или оставьте день пустым.",
  errorDateNeedsYear: "Укажите год.",
  errorDateFormat: "Запишите дату как день.месяц.год, например 16.04.1962.",
  errorDeathBeforeBirth: "Дата смерти раньше даты рождения.",
  errorTreeName: "Введите название древа.",
  somethingWrong: "Что-то пошло не так",
  loadFailed: "Не удалось загрузить древо",
  retry: "Повторить",
  viewerNote: "Вы можете смотреть это древо, но не менять его.",
  unnamed: "Без имени",
  map: "Карта",
  residence: "Город проживания",
  residenceHint:
    "Где живёт или жил(а). Введите хотя бы две буквы и выберите город.",
  residenceSearch: "Поиск города",
  residenceNone:
    "Город не найден. Проверьте написание или попробуйте город покрупнее рядом.",
  residenceFailed: "Поиск городов сейчас недоступен.",
  residenceClear: "Убрать город",
  family: "Семья",
  familyColor: "Цвет семьи {name}",
  colorNumber: "Цвет {n}",
  livesIn: "Живёт в",
  livedIn: "Жил(а) в",
  mapEmptyTitle: "Городов пока нет",
  mapEmptyIntro:
    "Откройте человека, нажмите «Изменить» и укажите город проживания. Он появится здесь.",
  mapEmptyViewer: "Ни у кого в этом древе пока не указан город проживания.",
  mapLabel: "Карта городов, где живут родственники",
  mapPeopleHere: "Людей: {n}",
  mapWithoutCity: "Без города: {n}",
  mapCities: "Города",
  share: "Поделиться древом",
  shareTitle: "Поделиться: «{tree}»",
  shareIntro:
    "Отправьте ссылку родственнику. Он откроет её, войдёт, и древо появится в его списке.",
  shareNewLink: "Новая ссылка-приглашение",
  shareCreate: "Создать ссылку",
  shareEditorHint: "Тот, кто откроет ссылку, сможет добавлять и менять людей.",
  shareViewerHint: "Тот, кто откроет ссылку, сможет смотреть, но не менять.",
  shareLinks: "Ссылки-приглашения",
  shareLink: "Ссылка-приглашение",
  shareLinkNote: "{role} · действует до {date}",
  shareCopy: "Копировать",
  shareCopied: "Ссылка скопирована",
  shareDeleteLink: "Удалить эту ссылку",
  sharePeople: "У кого есть доступ",
  shareNobody: "Пока только вы.",
  shareRoleOf: "Доступ: {email}",
  shareRemove: "Убрать доступ: {email}",
  roleViewer: "Просмотр",
  roleEditor: "Редактирование",
  roleOwner: "Владелец",
  inviteAccepted: "Теперь у вас есть доступ к древу «{tree}»",
  inviteFailed: "Эта ссылка-приглашение больше не работает. Попросите новую.",
  inviteSignIn:
    "Войдите или создайте аккаунт, чтобы открыть древо, в которое вас пригласили.",
  importData: "Импорт данных",
  exportData: "Экспорт данных",
  exportFileName: "семейное-древо",
  menu: "Меню",
  importIntro:
    "Добавить людей из файла в «{tree}». Те, кто уже есть в древе, остаются; дубликаты при импорте не ищутся.",
  importChoose: "Файл",
  importFormats: "Поддерживаемые файлы",
  importGedcom:
    "Стандартный файл семейного древа. Его умеют выгружать Ancestry, MyHeritage, FamilySearch, Gramps и большинство других программ.",
  importCsv:
    "Таблица, где каждая строка — один человек; делается в Excel или Google Таблицах. Первая строка — названия столбцов.",
  importJson: "Собственный формат Banyan: три списка — люди, родители и пары.",
  importColumns: "Столбцы",
  importSample: "Скачать пример",
  importFound: "Найдено в файле",
  importPeople: "Люди",
  importParentLinks: "Связи с родителями",
  importPartnerships: "Пары",
  importWarnBadDates: "Даты не распознаны и оставлены пустыми: {n}",
  importWarnUnknownRefs:
    "Связи с человеком, которого нет в файле, пропущены: {n}",
  importWarnDuplicateIds: "Строки с повторяющимся id пропущены: {n}",
  importErrorEmpty: "Файл пуст.",
  importErrorUnreadable:
    "Не удалось прочитать файл. Проверьте, что это файл GEDCOM, CSV или JSON.",
  importErrorNoHeader:
    "В первой строке должны быть названия столбцов, как минимум given_name или surname.",
  importErrorNoPeople: "В файле нет людей.",
  importErrorTooMany:
    "В файле больше {n} человек — это слишком много для одного импорта.",
  importFailed: "Не удалось прочитать файл",
  importRun: "Импортировать: {n}",
  importing: "Импорт…",
  importDone: "Импортировано людей: {n}",
  importFromFile: "Импорт из файла",
};

export type Dict = typeof en;
const dicts: Record<Locale, Dict> = { en, ru };

const KEY = "banyan.locale";
const EVENT = "banyan:locale";

function readLocale(): Locale {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved === "en" || saved === "ru") return saved;
  } catch {
    // Storage can be blocked; fall back to the browser language.
  }
  return window.navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

let sessionLocale: Locale | null = null;

export function setLocale(locale: Locale) {
  try {
    window.localStorage.setItem(KEY, locale);
  } catch {
    // Not persisted, but still applied for this visit via the event below.
    sessionLocale = locale;
  }
  document.documentElement.lang = locale;
  window.dispatchEvent(new Event(EVENT));
}

export function useLocale(): Locale {
  return useSyncExternalStore(
    subscribe,
    () => sessionLocale ?? readLocale(),
    () => "en",
  );
}

export function useT(): Dict {
  return dicts[useLocale()];
}

const noopSubscribe = () => () => {};

/** False during server render and hydration, true afterwards. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export function shortName(p: Person): string {
  return `${p.givenName} ${p.surname}`.trim();
}

/** The maiden name, when it differs from the current surname. */
export function maidenOf(p: Person): string {
  const maiden = p.maidenName?.trim() ?? "";
  return maiden && maiden !== p.surname.trim() ? maiden : "";
}

/** The short name, or a stand-in for a person saved without one. */
export function displayName(p: Person, t: Dict): string {
  return shortName(p) || t.unnamed;
}

/** Fills `{key}` placeholders in a translated string. */
export function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? "");
}

export function fullName(p: Person): string {
  return [p.givenName, p.patronymic, p.surname].filter(Boolean).join(" ");
}

/** A date for a list or a table: "about 1895", "12.03.1890 O.S.". */
export function formatDate(d: FuzzyDate | undefined, t: Dict): string {
  return describeDate(d, t);
}

/** A date for the person card: an Old Style day also gets its New Style one. */
export function formatDateInFull(d: FuzzyDate | undefined, t: Dict): string {
  return describeDateInFull(d, t);
}

export function lifespan(p: Person): string {
  const year = (d: FuzzyDate | undefined) =>
    d ? `${d.approx ? "~" : ""}${d.year}` : "?";
  // A living person shows the birth year alone.
  if (p.living) return year(p.birth);
  return `${year(p.birth)} – ${year(p.death)}`;
}
