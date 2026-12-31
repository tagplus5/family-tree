// User-facing text: api. See strings/index.ts for the conventions.
// The messages the Worker's API returns ({ error } and validation lists); the site shows them as they are.
import { count } from "../format.ts";

const oneOf = (field: string, allowed: readonly string[]): string => `Допустимые значения для ${field}: ${allowed.join(", ")}`;

/** The SITE_CREDENTIALS_KEY setup steps. */
const keyHelp = "Задайте в Worker переменную SITE_CREDENTIALS_KEY (32 случайных байта в кодировке base64) и повторите попытку.\n"
  + "  openssl rand -base64 32\n"
  + "  npx wrangler secret put SITE_CREDENTIALS_KEY --name family-tree";

export const api = {
  /** Setup and request-level errors (worker/index.js, worker/bundle.js). */
  http: {
    noDatabase: "Для D1 не настроена привязка DB. См. README → Deploy.",
    internalError: "Внутренняя ошибка",
    notFound: "Ничего не найдено",
    notFoundDot: "Ничего не найдено.",
    bodyNotJson: "Отправьте объект JSON.",
    crossOrigin: "Вносите изменения на сайте семейного дерева.",
    noMediaBinding: "Для R2 не настроена привязка MEDIA.",
    badMediaKey: "Неверный ключ",
    emptyDatabase: "База данных пуста. Выполните однократный импорт (README → Deploy).",
  },

  /** Signing in and who may see what (worker/auth.js, worker/index.js, worker/audit.js). */
  auth: {
    invalidLocale: "Выберите один из поддерживаемых языков.",
    localeForbidden: "Только участники могут сохранить выбранный язык.",
    accessNotConfigured: "Cloudflare Access не настроен. Семейные данные недоступны, пока не заданы ACCESS_TEAM_DOMAIN и ACCESS_AUD.",
    notSignedIn: "Вы не вошли через Cloudflare Access.",
    invalidToken: (detail: string) => `Недействительный токен Access: ${detail}`,
    noTreeAccess: "У вас нет доступа к этому дереву.",
    noTreesShared: "Вам пока не открыли доступ ни к одному семейному дереву. Попросите владельца прислать приглашение.",
    ownerOnly: "Доступно только владельцу.",
    ownerOnlyPreview: "Только владелец может просматривать дерево от лица других пользователей.",
  },

  /** Direct edits, edit previews and their scope checks (worker/index.js). */
  edit: {
    opsRequired: "В поле payload.ops нужен непустой список",
    personNotVisible: (id: string) => `В доступных вам деревьях нет человека с идентификатором ${id}.`,
    nameOnly: (id: string) => `Для записи ${id} вам доступно только имя. Изменять данные этого человека нельзя.`,
    familyNotVisible: (id: string) => `В доступных вам деревьях нет семьи ${id}.`,
    sourceNotVisible: (id: string) => `В доступных вам деревьях нет источника ${id}.`,
    sourceCitedOutsidePeople: "На этот источник также ссылаются записи о людях за пределами видимой вам части дерева. Обратитесь к владельцу.",
    sourceCitedOutsideFamilies: "На этот источник также ссылаются записи о семьях за пределами видимой вам части дерева. Обратитесь к владельцу.",
    agentsSuggest: "Агенты могут только предлагать изменения (POST /api/proposals со значением \"edit\" в поле kind).",
    editorsOnly: "Только редакторы могут менять дерево напрямую. Выберите «Предложить изменение».",
    personStatusHidden: "В этом режиме просмотра статус исследования человека недоступен.",
    reasonRequired: "Укажите причину (reason). Она сохранится в истории изменений.",
    conflict: "Пока вы редактировали запись, кто-то её изменил. Обновите страницу и повторите попытку.",
    cantEditOrSuggest: "В этом дереве вы не можете вносить или предлагать изменения.",
  },

  /** OpError messages from the edit engine (worker/ops.js). */
  ops: {
    /** Prefix for an error in one op of a list (1-based). */
    atOp: (n: number, message: string) => `Операция ${n}: ${message}`,
    opsRequired: "в поле ops нужен непустой список",
    tooMany: "слишком много операций в одной правке (максимум 500)",
    noPerson: (id: unknown) => `нет человека с идентификатором ${JSON.stringify(id)}`,
    noFamily: (id: unknown) => `нет семьи ${JSON.stringify(id)}`,
    entityInvalid: "в поле entity укажите \"person\" или \"family\"",
    noFact: (what: string, fid: unknown) => `нет ${what === "event" ? "события" : what === "name" ? "имени" : "факта"} ${JSON.stringify(fid)}`,
    eventNeedsType: "укажите тип события (type)",
    citationEmpty: "для ссылки на источник укажите его идентификатор (source), название (title), адрес (url) или примечание (note)",
    personalTitle: "Личные сведения",
    personalNotForAgents: "только человек может ссылаться на то, что знает лично. Агентам это недоступно",
    settledBy: {
      sex: "исправление пола",
      merge: "объединение записей",
      familyDelete: "удаление семьи",
    },
    settledNote: (why: string) => `Находка закрыта автоматически. С этой правкой выполнен запрос на ${why}.`,
    noSource: (id: unknown) => `нет источника ${JSON.stringify(id)}`,
    citationUrl: "поле url в ссылке на источник должно начинаться с http(s)://",
    citationEnum: (field: string, allowed: readonly string[]) => oneOf(`поля ${field} в ссылке на источник`, allowed),
    mediaType: (allowed: readonly string[]) => oneOf("типа медиафайла (type)", allowed),
    nameEmpty: "укажите имя или фамилию",
    personExists: (id: string) => `человек с идентификатором ${id} уже есть в дереве`,
    personSetRequired: "для person.update нужен непустой объект set",
    personSetUnknown: (fields: readonly string[]) => `неизвестные поля объекта set в person.update: ${fields.join(", ")}`,
    personStatus: (allowed: readonly string[]) => oneOf("research_status", allowed),
    personStatusNote: "в поле status_note укажите текст или null",
    personNeedsName: "для person.create укажите хотя бы одно имя",
    sexInvalid: "в поле sex укажите M, F или U",
    unlinkFirst: "сначала удалите связи этого человека со всеми семьями",
    samePerson: "поля keep и drop указывают на одного и того же человека",
    keepOneName: "у человека должно остаться хотя бы одно имя",
    reviewStatus: "в поле status укажите unverified, verified или disputed",
    noCitation: (index: number, fid: string) => `у факта ${fid} нет ссылки с индексом ${index}`,
    verifyNeedsSource: "для подтверждения факта нужна ссылка хотя бы на один источник",
    noCitationAtIndex: "нет ссылки с таким индексом",
    familyExists: (id: string) => `семья ${id} уже существует`,
    familyNeedsMember: "в семье должен быть хотя бы один человек",
    roleInvalid: "в поле role укажите \"husband\" или \"wife\"",
    sameFamily: "поля keep и drop указывают на одну и ту же семью",
    spousesDiffer: (role: string) => `в этих семьях указаны разные ${role === "husband" ? "мужья" : "жёны"}. Сначала объедините записи об этих людях`,
    sourceNeedsData: "для source.upsert нужен объект data",
    sourceNeedsTitle: "укажите название источника (title)",
    sourceType: (allowed: readonly string[]) => oneOf("типа источника (type)", allowed),
    sourceUrl: "поле url источника должно начинаться с http(s)://",
    sameSource: "поля keep и drop указывают на один и тот же источник",
    sourceStillCited: (id: string, n: number) => `на источник ${id} по-прежнему ссылаются ${count("ru", n, "раз", "раза", "раз")}. Объедините его с другим источником`,
    fileKey: "в поле file укажите ключ R2 вида uploads/…",
    noMedia: (file: unknown) => `в записи об этом человеке нет фото или документа с ключом ${JSON.stringify(file)}`,
    mediaPlaces: (max: number) => `для фото или документа можно указать максимум ${count("ru", max, "дополнительное место", "дополнительных места", "дополнительных мест")}`,
    placeKey: "ключ места (key) может содержать до 64 строчных букв, цифр и дефисов, например leeds или fenwick-row-14",
    placeName: "укажите название места (name)",
    placeCoord: (f: string, lim: number) => `${f === "lat" ? "широта (lat)" : "долгота (lng)"} должна быть числом от -${lim} до ${lim}`,
    placeTexts: (max: number) => `для места можно указать максимум ${count("ru", max, "вариант записи", "варианта записи", "вариантов записи")}`,
    placeNew: "укажите координаты (lat и lng) или выберите место уровнем выше, чтобы использовать его координаты",
    placeCoordPair: "укажите и lat, и lng или оставьте оба поля пустыми",
    placeType: (allowed: readonly string[]) => oneOf("типа места (type)", allowed),
    placeCycle: "место не может находиться внутри самого себя",
    placeDepth: (max: number) => `максимальная глубина вложенности мест — ${count("ru", max, "уровень", "уровня", "уровней")}`,
    placeNames: (max: number) => `у места может быть максимум ${count("ru", max, "другое название", "других названия", "других названий")}`,
    placeYear: "в полях from и to для названия укажите годы, например 1919",
    samePlace: "поля keep и drop указывают на одно и то же место",
    placeMergeInside: "нельзя объединить место с другим местом внутри него",
    placeHasChildren: (n: number) => `внутри есть ещё ${count("ru", n, "место", "места", "мест")}. Сначала переместите или удалите ${n === 1 ? "его" : "их"}`,
    placeLinked: (n: number) => `в дереве есть ${count("ru", n, "факт", "факта", "фактов")} с указанием этого места. Объедините это место с другим`,
    noPlace: (key: string) => `нет места с ключом ${JSON.stringify(key)}`,
    transcriptTooLong: (max: number) => `в расшифровке допускается максимум ${count("ru", max, "символ", "символа", "символов")}`,
    unknownOp: (op: unknown) => `неизвестная операция ${JSON.stringify(op)}`,
    missingMember: (fid: string, pid: string) => `семья ${fid} ссылается на отсутствующую запись о человеке ${pid}`,
  },

  /** The suggestions queue (worker/index.js). */
  proposals: {
    cantSuggest: "Вы не можете вносить предложения в этом дереве.",
    kindInvalid: "В поле kind укажите research или edit",
    batchInvalid: "Пакет данных не прошёл проверку.",
    noSuch: "Предложение не найдено.",
    alreadyDecided: (status: string) => `У этого предложения уже установлен статус ${status}.`,
    authorWithdraws: "Отозвать предложение может только его автор.",
    editorsReview: "Рассматривать предложения могут только редакторы.",
    noLongerApplies: (reason: string) => `Это предложение больше нельзя применить. Причина — ${reason}`,
    treeChanged: "Во время одобрения дерево изменилось. Повторите попытку.",
    peopleMissing: (dropped: number, missing: string[]) =>
      `В дереве больше нет ${missing.length === 1 ? "записи об этом человеке" : `записей об этих людях (${missing.length})`} — ${missing.join(", ")}. В предложении есть ${count("ru", dropped, "пункт", "пункта", "пунктов")} с этими данными. Одобрите остальные пункты или отклоните предложение целиком.`,
    noLongerValidates: (errors: string[]) =>
      `Пакет данных больше не проходит проверку. ${errors.slice(0, 3).join("; ")}${errors.length > 3 ? ` (и ещё ${errors.length - 3})` : ""}`,
  },

  /** To-dos and the work queue (worker/index.js). */
  todos: {
    cantAdd: "В этом дереве вы не можете добавлять задачи.",
    taskRequired: "Заполните поле task",
    priorityInvalid: "В поле priority укажите high, medium или low",
    personNotVisible: "В доступных вам деревьях нет такого человека.",
    editorsAssign: "Только редакторы могут назначать задачи другим людям.",
    noSuch: "Задача не найдена.",
    changed: "Кто-то изменил задачу. Обновите страницу и повторите попытку.",
    statusInvalid: (allowed: readonly string[]) => oneOf("status", allowed),
    agentsNeedReview: "Закончив работу, агенты переводят задачу в статус needs_review. Закрывает задачу редактор.",
    statusNotAllowed: "Изменить статус может только исполнитель или редактор.",
    editorsDetails: "Менять детали задачи могут только редакторы.",
    outcomeNotAllowed: "Записать результат может только исполнитель или редактор.",
    alreadyAssigned: (who: string) => `У задачи уже есть исполнитель — ${who}.`,
    closed: "Задача закрыта.",
    claimedFirst: "Задачу уже взял кто-то другой.",
  },

  /** Resolving, dismissing and reopening findings (worker/index.js). */
  findings: {
    noSuch: "Находка не найдена.",
    editorsResolve: "Закрывать находки могут только редакторы.",
    changed: "Кто-то изменил находку. Обновите страницу и повторите попытку.",
    statusInvalid: (allowed: readonly string[]) => oneOf("status", allowed),
    dismissReason: "Объясните, почему дерево останется без изменений. Ответ сохранится вместе с находкой.",
  },

  /** History, provenance and reverting (worker/index.js, worker/audit.js). */
  history: {
    editorsFull: "Полная история доступна только редакторам.",
    editorsRuns: "Запуски исследовательских агентов видны только редакторам.",
    noSuchRun: "Запуск не найден.",
    editorsRevert: "Отменять изменения могут только редакторы.",
    noSuchChange: "Изменение не найдено.",
    revertConflict: "С тех пор эти записи изменились. Сначала отмените более поздние изменения.",
  },

  /** Comments on people and families (worker/index.js). */
  comments: {
    empty: "Комментарий пуст.",
    authorOrEditorResolves: "Закрыть комментарий может только его автор или редактор.",
  },

  /** Photo and document uploads (worker/index.js). */
  uploads: {
    fileType: "Загрузите файл JPEG, PNG, WebP, GIF или PDF.",
    tooLarge: "Размер файла не должен превышать 20 МБ.",
    reportTooLarge: "Размер отчёта в формате Markdown не должен превышать 1 МБ.",
    documentType: "Выберите attachment (вложение) или report (отчёт).",
    reportFormat: "Выберите файл Markdown в кодировке UTF-8 с расширением .md или .markdown.",
    invalidMetadata: "Неверное имя файла или заголовок.",
    nameRequired: "Укажите имя файла.",
    emptyFile: "Выберите непустой файл.",
    crossOrigin: "Загружайте файлы с сайта семейного дерева.",
    documentsHidden: "В этом режиме просмотра вложения для этого человека недоступны.",
    personRequired: "Укажите, к кому относится файл (person).",
    tooManyPeople: "Файл можно прикрепить к записям не более 50 человек за раз.",
    uploadNotOwned: "Можно прикреплять только файлы, которые вы загрузили сами.",
    addAttachment: "Добавить вложение",
    addReport: "Добавить отчёт",
  },

  /** One-time upload links for AI clients (worker/upload-slots.js, get_upload_link in worker/mcp.js). */
  uploadLinks: {
    putOnly: "Отправьте файл методом PUT (curl -T file '<link>').",
    invalid: "Ссылка для загрузки недействительна. Её уже использовали, срок её действия истёк или её не выдавали. Запросите новую с помощью get_upload_link.",
    tooManyOpen: (n: number) => `У вас уже есть ${count("ru", n, "неиспользованная ссылка", "неиспользованные ссылки", "неиспользованных ссылок")} для загрузки. Сначала используйте часть ссылок или дождитесь окончания срока их действия (15 минут).`,
    personRequired: "Укажите, к кому относится вложение (person).",
    how: "Чтобы отправить файл из своей рабочей среды, выполните приведённую ниже команду один раз в течение 15 минут. Пока вы её не выполните, файл не загрузится. Ответ будет таким же, как у add_attachment, а для фото — как у upload_media. Если вместо загрузки появляется страница входа или сетевая ошибка, возможно, владелец сайта ещё не открыл /upload для загрузки по ссылке или сайт недоступен из вашей рабочей среды. Попросите участника загрузить файл на странице человека.",
  },

  /** Exports and imports (worker/index.js). */
  export: {
    editorsOnly: "Экспортировать данные могут только редакторы и владелец.",
    ownerWholeDatabase: "Экспортировать всю базу данных может только владелец.",
    gedcomxRequired: "Отправьте документ GEDCOM X в формате JSON с полем persons.",
  },

  /** Relationship paths and linking yourself to a person (worker/index.js). */
  graph: {
    pickTwo: "Выберите двух человек, которых вы видите в дереве.",
    pickSomeone: "Выберите человека из доступного вам дерева.",
  },

  /** Trees, views, members and grants (worker/index.js, owner only). */
  admin: {
    treeFields: "Заполните поля name и definition",
    viewFields: "Заполните поля name и filter",
    livingInvalid: "В поле filter.living укажите full, names-only, anonymous или hidden",
    grantFields: "Заполните поля principal и tree_id",
    roleInvalid: "В поле role укажите editor, member или agent",
    accessGroupUnreadable: "Не удалось прочитать данные группы Access.",
    accessGroupEmpty: "Нельзя оставлять группу Access пустой.",
    accessManual: (email: string, action: "add" | "remove") =>
      `В разделе Zero Trust → Access ${action === "add" ? `добавьте адрес ${email} в группу или политику Access` : `удалите адрес ${email} из группы или политики Access`} для этого приложения. Чтобы автоматизировать это действие, задайте CF_API_TOKEN, CF_ACCOUNT_ID и ACCESS_GROUP_ID.`,
  },

  /** The research sites list and its credentials (worker/sites.js). */
  sites: {
    ownerOnly: "Менять список сайтов для исследований может только владелец.",
    readersOnly: "Список сайтов для исследований доступен только редакторам и исследовательским агентам.",
    invalidMetadata: "Неверное имя файла или заголовок.",
    nameRequired: "Заполните поле name",
    urlInvalid: "В поле url укажите адрес сайта, начинающийся с https:// или http://",
    searchUrlInvalid: "Значение search_url должно начинаться с https:// или http://",
    searchUrlPlaceholder: "В search_url нужен хотя бы один из шаблонов {given}, {surname}, {birth_year} или {place}",
    domainInvalid: (domain: string) => `В поле domains вместо ${JSON.stringify(domain)} укажите имя хоста, например example.org`,
    accessInvalid: (allowed: readonly string[]) => oneOf("access", allowed),
    qualityInvalid: (allowed: readonly string[]) => oneOf("source_quality", allowed),
    sortNumber: "В поле sort укажите число",
    idInvalid: "В поле id допустимы только строчные буквы, цифры и дефисы",
    idTaken: (id: string) => `Сайт с идентификатором ${id} уже существует.`,
    noSuch: "Сайт для исследований не найден.",
    credentialKind: (allowed: readonly string[]) =>
      `${oneOf("kind", allowed)}. Агенты используют только ключи API или HTTP-аутентификацию. Если на сайт нужно входить через браузер, агент оставит вам задачу.`,
    headerName: "В поле name укажите имя HTTP-заголовка, например X-Api-Key или Authorization",
    headerForbidden: (name: string) => `Заголовок ${name} использовать нельзя. Агентам запрещено отправлять файлы cookie и заголовки соединения в качестве учётных данных.`,
    headerValue: "Заполните поле value (одна строка, до 4000 символов)",
    queryName: "В поле name укажите имя параметра URL, например api_key",
    queryValue: "Заполните поле value (одна строка, до 2000 символов)",
    usernameRequired: "Заполните поле username без двоеточий",
    passwordRequired: "Заполните поле password",
    noCredential: "Для этого сайта нет сохранённых учётных данных.",
  },

  /** Cloud research runs, profiles, quality reviews, stories, library and relatives (worker/agent/routes.js). */
  agentRuns: {
    editorsOnly: "Запускать исследовательских агентов могут только редакторы.",
    notSetUp: "Исследовательские агенты ещё не настроены. Включите их в сборку Worker (npm run build:agents) и разверните её. См. docs/agents/operations.md → Cloud research agents.",
    kindInvalid: "В поле kind укажите research, quality, story, library или relatives",
    todoClosed: "Эта задача закрыта.",
    todoBusy: "Исследовательский агент уже работает над этой задачей.",
    todoAssigned: (who: string) => `Исполнитель задачи — ${who}. Сначала отмените назначение.`,
    personNotInTree: "Этого человека нет в дереве.",
    livingNotResearched: "В вашем режиме просмотра дерева данные этого человека скрыты, поэтому начать исследование о нём нельзя.",
    needTarget: "Укажите задачу, выберите человека или опишите, что нужно исследовать.",
    todoChanged: "Тем временем кто-то изменил задачу. Обновите страницу и повторите попытку.",
    runNotStarted: (reason: string) => `Не удалось запустить агента: ${reason}`,
    reviewNotStarted: (reason: string) => `Не удалось начать проверку: ${reason}`,
    noSuchRun: "Запуск не найден.",
    finished: "Этот запуск уже завершён.",
    profileLiving: "В вашем режиме просмотра дерева данные этого человека скрыты, поэтому составить профиль нельзя.",
    nothingToReview: "С такими параметрами нет открытых пунктов для проверки.",
    qualityOnly: "Можно применить только результаты проверки качества данных.",
    reviewNotFinished: "Дождитесь окончания проверки.",
    storyMode: "В поле mode укажите review или draft",
    noSuchStory: "История не найдена.",
    storyPeople: "Выберите, о ком будет история.",
    notInTree: (id: string) => `В этом дереве нет записи ${id}.`,
    storyLiving: (name: string) => `В вашем режиме просмотра дерева данные записи «${name}» скрыты. Этого человека можно упомянуть по имени, но нельзя посвятить ему историю.`,
    libraryN: (max: number) => `В поле n укажите число от 0 до ${max}`,
    libraryEmpty: "Нет ни историй для проверки, ни кандидатов для новых историй.",
    relativesPerson: "Укажите, чьих родственников нужно найти (person).",
    relativesLiving: "В вашем режиме просмотра дерева данные этого человека скрыты, поэтому искать его родственников нельзя.",
  },

  /** The page assistant's HTTP routes (worker/agent/chat-routes.js). */
  chat: {
    editorsOnly: "Помощник доступен только редакторам.",
    notSetUp: "Помощник ещё не настроен. Агенты не включены в сборку этого Worker. См. docs/agents/operations.md → Page assistant.",
    noSuchChat: "Чат не найден.",
    noSuchChange: "Изменение не найдено.",
    saySomething: "Напишите сообщение.",
    tooLong: (max: number) => `Сообщение может содержать максимум ${count("ru", max, "символ", "символа", "символов")}.`,
    undoAppliedOnly: "Можно отменить только уже применённое изменение.",
    editGone: "Этой правки больше нет в истории изменений.",
    undoConflict: "С тех пор эти записи изменились. Сначала отмените более поздние изменения.",
    alreadyDecided: (status: string) => `У этого изменения уже установлен статус ${status}.`,
    cantApply: (reason: string) => `Это изменение больше нельзя применить. Причина — ${reason}`,
    alreadyInTree: "эти сведения уже есть в дереве",
    changedMeanwhile: "Тем временем кто-то изменил эти записи. Попросите помощника проверить их ещё раз.",
    files: {
      targetRequired: "Укажите человека или источник либо откройте соответствующую страницу.",
      notVisible: "Эта запись или файл недоступны в вашем режиме просмотра дерева.",
      external: "Ссылка ведёт за пределы закрытого хранилища медиафайлов. Содержимое не прочитано.",
      unavailable: "На этом сайте нельзя читать файлы такого формата.",
      missing: "Файл указан в записи, но его нет в закрытом хранилище медиафайлов.",
      tooLarge: "Помощник не может просматривать файлы размером более 8 МиБ.",
      noText: "Не найдено содержимого, которое можно прочитать.",
      unreadable: "Не удалось прочитать файл.",
      scan: "Не удалось извлечь текст из PDF. Если это скан, прикрепите нужную страницу как изображение или добавьте расшифровку.",
      unsupported: "Помощник не может прочитать файл такого формата. Прикрепите изображение, PDF с возможностью поиска по тексту, текстовый отчёт или офисный документ поддерживаемого формата.",
      imageOffset: "Изображения читаются целиком. Чтобы рассмотреть отдельную часть, укажите её в параметре focus.",
      budget: "Дневной бюджет помощника на ИИ исчерпан.",
    },
    /** Notices in the conversation when a reply was stopped or failed. */
    stopped: "Остановлено.",
    replyFailed: "Помощнику не удалось ответить. Повторите попытку. Если ошибка повторится, проверьте журналы Worker.",
  },

  /** Research batch validation (worker/research.js validateBatch); `at` is where in the batch, e.g. findings[0]. */
  batch: {
    notObject: "batch должен быть объектом JSON",
    objectsRequired: (key: string) => `поле ${key} должно содержать список объектов`,
    peopleArray: (key: string) => `поле ${key}.people должно содержать список идентификаторов людей`,
    missingPerson: (at: string) => `${at}: не указан человек (person)`,
    personNotInTree: (at: string, id: unknown) => `${at}: в этом дереве нет человека с идентификатором ${JSON.stringify(id)}`,
    noSources: (at: string) => `${at}: нет источников (sources). Для каждого утверждения нужна ссылка на источник`,
    sourceTitle: (at: string, j: number) => `${at}.sources[${j}]: не указано название (title)`,
    sourceWhere: (at: string, j: number) => `${at}.sources[${j}]: укажите ссылку (url) или поясните в примечании (note), где найти запись`,
    findingKind: (at: string, allowed: readonly string[]) => `${at}: ${oneOf("kind", allowed)}`,
    confidence: (at: string) => `${at}: в поле confidence укажите high, medium или low`,
    emptyFinding: (at: string) => `${at}: поле finding пусто`,
    factId: (at: string) => `${at}: в поле fact укажите идентификатор факта, например e3 (событие) или n1 (имя)`,
    proposedOps: (at: string) => `${at}: в поле proposed_ops укажите список операций редактирования`,
    proposedDelete: (at: string) => `${at}: операции в proposed_ops не могут удалять людей`,
    resolutionSet: (at: string) => `${at}: поле resolution заполняют редакторы. Не включайте его в результаты исследования`,
    peopleStatus: (at: string, allowed: readonly string[]) => `${at}: ${oneOf("status", allowed)}`,
    missingTitle: (at: string) => `${at}: не указан заголовок (title)`,
    missingSlug: (at: string) => `${at}: не указан идентификатор истории (slug)`,
    emptyBody: (at: string) => `${at}: нет текста истории (body)`,
    keepCitations: (at: string) => `${at}: нет источников (sources). Сохраните ссылки на источники из истории`,
    todoPriority: (at: string) => `${at}: в поле priority укажите high, medium или low`,
    missingTask: (at: string) => `${at}: не указан текст задачи (task)`,
    todoDoneId: (at: string) => `${at}: укажите идентификатор задачи (id) или её текст (task)`,
    logResult: (at: string) => `${at}: в поле result укажите found, nil или inconclusive`,
    logSearched: (at: string) => `${at}: в поле searched укажите, где вёлся поиск (коллекция, сайт или архив)`,
    noMedia: "media: пока что фотографии может прикреплять только владелец. Через пакет исследования это сделать нельзя",
  },

  /** Editing stories directly (worker/stories.js). */
  stories: {
    editorsOnly: "Писать и менять истории напрямую могут только редакторы. Отправьте историю как предложение.",
    noSuch: (slug: string) => `В этом дереве нет доступной вам для редактирования истории «${slug}».`,
    changed: "С тех пор как вы открыли историю, она изменилась. Обновите страницу и повторите попытку.",
    bodyRequired: "Добавьте текст истории.",
    invalid: "История не прошла проверку.",
  },

  /** The MCP server (worker/mcp.js): JSON-RPC errors and tool errors an AI client shows its user. */
  mcp: {
    tooLargeToEmbed: "Файл не включён в ответ, так как его размер превышает 8 МБ. Участник может войти на сайт и открыть файл по ссылке download_url.",
    imageTooLarge: "Изображение слишком велико для ИИ-клиента, а уменьшить его здесь не удалось. Участник может войти на сайт и открыть изображение по ссылке download_url.",
    imageScaled: (original: { width: number; height: number } | null | undefined) =>
      `Изображение уменьшено до допустимого для ИИ-клиента размера${original ? ` (оригинал — ${original.width}×${original.height} пикс.)` : ""}. После входа на сайт участник может открыть оригинал по ссылке download_url.`,
    cards: {
      title: "Записи семейного дерева",
      open: "Открыть в семейном дереве",
      loading: "Загрузка записей…",
      empty: "В этом результате нет связанных записей.",
      failed: "Не удалось загрузить записи.",
      cancelled: "Запрос отменён.",
      unavailable: "В этом приложении не удалось загрузить карточки. Записи со ссылками на сайт есть в ответе.",
      suggestion: (id: number) => `Предложение №${id}`,
      run: (id: string) => `Запуск агента ${id}`,
      todo: (id: number) => `Задача №${id}`,
      report: "Отчёт",
      attachment: "Вложение",
      photo: "Фото или скан",
    },
    resourceNotFound: "Ресурс MCP не найден.",
    requestTooLarge: "Запрос MCP слишком велик.",
    parseError: "Ошибка разбора. Тело запроса должно содержать сообщение JSON-RPC 2.0.",
    invalidRequest: "Некорректный запрос. Ожидался запрос JSON-RPC 2.0.",
    unknownMethod: (m: string) => `Метод не найден: ${m}`,
    unknownTool: (t: string) => `Неизвестный инструмент: ${t}`,
    toolNotAllowed: (t: string) => `Для вызова ${t} нужна роль, которой у вас нет ни в одном дереве.`,
    badArguments: (detail: string) => `Неверные аргументы: ${detail}`,
    missing: (field: string) => `Заполните поле ${field}.`,
    notInTree: (id: string) => `Записи ${id} нет в этом дереве или она скрыта в вашем режиме просмотра.`,
    noStory: (slug: string) => `В вашем режиме просмотра дерева нет истории «${slug}».`,
    badOrigin: "Запросы к серверу MCP с этого сайта запрещены.",
    postOnly: "Сервер MCP принимает запросы JSON-RPC методом POST (Streamable HTTP без потока SSE).",
    mediaTooLarge: (mb: number) => `Размер файла превышает ${mb} МБ. Передать его через MCP нельзя. Откройте файл на сайте.`,
    badBase64: "В поле data_base64 указаны некорректные данные base64.",
    oneSource: "Передайте файл одним из двух способов — через url или data_base64.",
    badUrl: "В поле url укажите общедоступную ссылку https на файл с другого сайта. Для доступа не должен требоваться вход.",
    urlFailed: (status: number) => `Не удалось скачать файл по адресу из поля url (HTTP ${status}). Если требуется вход, скачайте файл в своей рабочей среде и используйте get_upload_link.`,
    urlUnreachable: "Не удалось скачать файл по адресу из поля url. Если требуется вход, скачайте файл в своей рабочей среде и используйте get_upload_link.",
    transcriptReason: "Дословная расшифровка файла",
    transcriptAfterReview: "Расшифровка пока не сохранена. Вложение ожидает проверки. После одобрения добавьте расшифровку с помощью set_transcript.",
    failed: (status: number, msg: string) => `${msg} (HTTP ${status})`,
  },

  /** Encryption key setup for research site credentials (worker/secrets.js). */
  secrets: {
    keyHelp,
    keyMissing: `Не удалось сохранить учётные данные. Переменная SITE_CREDENTIALS_KEY не задана. ${keyHelp}`,
    keyInvalid: `Ключ SITE_CREDENTIALS_KEY должен содержать 32 байта в кодировке base64. ${keyHelp}`,
  },
} as const;
