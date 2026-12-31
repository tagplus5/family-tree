// User-facing text: api. See strings/index.ts for the conventions.
// The messages the Worker's API returns ({ error } and validation lists); the site shows them as they are.
import { count } from "../format.ts";

const oneOf = (field: string, allowed: readonly string[]): string => `Допустимі значення для ${field}: ${allowed.join(", ")}`;

/** The SITE_CREDENTIALS_KEY setup steps. */
const keyHelp = "Задайте у Worker змінну SITE_CREDENTIALS_KEY (32 випадкові байти в кодуванні base64) і повторіть спробу.\n"
  + "  openssl rand -base64 32\n"
  + "  npx wrangler secret put SITE_CREDENTIALS_KEY --name family-tree";

export const api = {
  /** Setup and request-level errors (worker/index.js, worker/bundle.js). */
  http: {
    noDatabase: "Для D1 не налаштовано прив’язку DB. Див. README → Deploy.",
    internalError: "Внутрішня помилка",
    notFound: "Нічого не знайдено",
    notFoundDot: "Нічого не знайдено.",
    bodyNotJson: "Надішліть об’єкт JSON.",
    crossOrigin: "Вносьте зміни на сайті родинного дерева.",
    noMediaBinding: "Для R2 не налаштовано прив’язку MEDIA.",
    badMediaKey: "Хибний ключ",
    emptyDatabase: "База даних порожня. Виконайте одноразове імпортування (README → Deploy).",
  },

  /** Signing in and who may see what (worker/auth.js, worker/index.js, worker/audit.js). */
  auth: {
    invalidLocale: "Виберіть одну з підтримуваних мов.",
    localeForbidden: "Лише учасники можуть зберігати вибрану мову.",
    accessNotConfigured: "Cloudflare Access не налаштовано. Родинні дані недоступні, доки не задано ACCESS_TEAM_DOMAIN і ACCESS_AUD.",
    notSignedIn: "Ви не ввійшли через Cloudflare Access.",
    invalidToken: (detail: string) => `Недійсний токен Access: ${detail}`,
    noTreeAccess: "У вас немає доступу до цього дерева.",
    noTreesShared: "Вам ще не надали доступу до жодного родинного дерева. Попросіть власника надіслати запрошення.",
    ownerOnly: "Доступно лише власнику.",
    ownerOnlyPreview: "Лише власник може переглядати дерево так, як його бачать інші користувачі.",
  },

  /** Direct edits, edit previews and their scope checks (worker/index.js). */
  edit: {
    opsRequired: "У полі payload.ops має бути непорожній список",
    personNotVisible: (id: string) => `У доступних вам деревах немає людини з ідентифікатором ${id}.`,
    nameOnly: (id: string) => `У записі ${id} вам доступне лише ім’я. Змінювати дані цієї людини не можна.`,
    familyNotVisible: (id: string) => `У доступних вам деревах немає сім’ї ${id}.`,
    sourceNotVisible: (id: string) => `У доступних вам деревах немає джерела ${id}.`,
    sourceCitedOutsidePeople: "На це джерело також посилаються записи про людей поза доступною вам частиною дерева. Зверніться до власника.",
    sourceCitedOutsideFamilies: "На це джерело також посилаються записи про сім’ї поза доступною вам частиною дерева. Зверніться до власника.",
    agentsSuggest: "Агенти можуть лише пропонувати зміни (POST /api/proposals зі значенням \"edit\" у полі kind).",
    editorsOnly: "Лише редактори можуть змінювати дерево безпосередньо. Виберіть «Запропонувати зміну».",
    personStatusHidden: "У цьому режимі перегляду статус дослідження людини недоступний.",
    reasonRequired: "Укажіть причину (reason). Вона збережеться в історії змін.",
    conflict: "Поки ви редагували запис, хтось його змінив. Оновіть сторінку й повторіть спробу.",
    cantEditOrSuggest: "У цьому дереві ви не можете вносити чи пропонувати зміни.",
  },

  /** OpError messages from the edit engine (worker/ops.js). */
  ops: {
    /** Prefix for an error in one op of a list (1-based). */
    atOp: (n: number, message: string) => `Операція ${n}: ${message}`,
    opsRequired: "у полі ops має бути непорожній список",
    tooMany: "забагато операцій в одній правці (щонайбільше 500)",
    noPerson: (id: unknown) => `немає людини з ідентифікатором ${JSON.stringify(id)}`,
    noFamily: (id: unknown) => `немає сім’ї ${JSON.stringify(id)}`,
    entityInvalid: "у полі entity вкажіть \"person\" або \"family\"",
    noFact: (what: string, fid: unknown) => `немає ${what === "event" ? "події" : what === "name" ? "імені" : "факту"} ${JSON.stringify(fid)}`,
    eventNeedsType: "укажіть тип події (type)",
    citationEmpty: "для посилання на джерело вкажіть його ідентифікатор (source), назву (title), адресу (url) або примітку (note)",
    personalTitle: "Відомо особисто",
    personalNotForAgents: "лише людина може посилатися на те, що знає особисто. Агентам це недоступно",
    settledBy: {
      sex: "виправлення статі",
      merge: "об’єднання записів",
      familyDelete: "видалення сім’ї",
    },
    settledNote: (why: string) => `Знахідку закрито автоматично. Цією правкою виконано запит на ${why}.`,
    noSource: (id: unknown) => `немає джерела ${JSON.stringify(id)}`,
    citationUrl: "значення url у посиланні на джерело має починатися з http(s)://",
    citationEnum: (field: string, allowed: readonly string[]) => oneOf(`поля ${field} у посиланні на джерело`, allowed),
    mediaType: (allowed: readonly string[]) => oneOf("типу медіафайлу (type)", allowed),
    nameEmpty: "укажіть ім’я або прізвище",
    personExists: (id: string) => `людина з ідентифікатором ${id} уже є в дереві`,
    personSetRequired: "для person.update потрібен непорожній об’єкт set",
    personSetUnknown: (fields: readonly string[]) => `невідомі поля об’єкта set у person.update: ${fields.join(", ")}`,
    personStatus: (allowed: readonly string[]) => oneOf("research_status", allowed),
    personStatusNote: "у полі status_note вкажіть текст або null",
    personNeedsName: "для person.create вкажіть принаймні одне ім’я",
    sexInvalid: "у полі sex вкажіть M, F або U",
    unlinkFirst: "спершу видаліть зв’язки цієї людини з усіма сім’ями",
    samePerson: "поля keep і drop вказують на ту саму людину",
    keepOneName: "у людини має залишитися хоча б одне ім’я",
    reviewStatus: "у полі status вкажіть unverified, verified або disputed",
    noCitation: (index: number, fid: string) => `у факту ${fid} немає посилання з індексом ${index}`,
    verifyNeedsSource: "для підтвердження факту потрібне посилання хоча б на одне джерело",
    noCitationAtIndex: "немає посилання з таким індексом",
    familyExists: (id: string) => `сім’я ${id} уже існує`,
    familyNeedsMember: "у сім’ї має бути хоча б одна людина",
    roleInvalid: "у полі role вкажіть \"husband\" або \"wife\"",
    sameFamily: "поля keep і drop вказують на ту саму сім’ю",
    spousesDiffer: (role: string) => `у цих сім’ях указано різних ${role === "husband" ? "чоловіків" : "дружин"}. Спершу об’єднайте записи про цих людей`,
    sourceNeedsData: "для source.upsert потрібен об’єкт data",
    sourceNeedsTitle: "укажіть назву джерела (title)",
    sourceType: (allowed: readonly string[]) => oneOf("типу джерела (type)", allowed),
    sourceUrl: "значення url джерела має починатися з http(s)://",
    sameSource: "поля keep і drop вказують на те саме джерело",
    sourceStillCited: (id: string, n: number) => `джерело ${id} досі цитують ${count("uk", n, "раз", "рази", "разів")}. Об’єднайте його з іншим джерелом`,
    fileKey: "у полі file вкажіть ключ R2 на зразок uploads/…",
    noMedia: (file: unknown) => `у записі про цю людину немає фото чи документа з ключем ${JSON.stringify(file)}`,
    mediaPlaces: (max: number) => `для фото чи документа можна вказати щонайбільше ${count("uk", max, "додаткове місце", "додаткові місця", "додаткових місць")}`,
    placeKey: "ключ місця (key) може містити до 64 малих літер, цифр і дефісів, наприклад leeds або fenwick-row-14",
    placeName: "укажіть назву місця (name)",
    placeCoord: (f: string, lim: number) => `${f === "lat" ? "широта (lat)" : "довгота (lng)"} має бути числом від -${lim} до ${lim}`,
    placeTexts: (max: number) => `для місця можна вказати щонайбільше ${count("uk", max, "варіант запису", "варіанти запису", "варіантів запису")}`,
    placeNew: "укажіть координати (lat і lng) або виберіть місце на рівень вище, щоб використати його координати",
    placeCoordPair: "укажіть і lat, і lng або залиште обидва поля порожніми",
    placeType: (allowed: readonly string[]) => oneOf("типу місця (type)", allowed),
    placeCycle: "місце не може бути всередині самого себе",
    placeDepth: (max: number) => `максимальна глибина вкладеності місць — ${count("uk", max, "рівень", "рівні", "рівнів")}`,
    placeNames: (max: number) => `місце може мати щонайбільше ${count("uk", max, "іншу назву", "інші назви", "інших назв")}`,
    placeYear: "у полях from і to для назви вкажіть роки, наприклад 1919",
    samePlace: "поля keep і drop вказують на те саме місце",
    placeMergeInside: "не можна об’єднати місце з іншим місцем усередині нього",
    placeHasChildren: (n: number) => `усередині є ще ${count("uk", n, "місце", "місця", "місць")}. Спершу перемістіть або видаліть ${n === 1 ? "його" : "їх"}`,
    placeLinked: (n: number) => `у дереві є ${count("uk", n, "факт", "факти", "фактів")} із зазначенням цього місця. Об’єднайте це місце з іншим`,
    noPlace: (key: string) => `немає місця з ключем ${JSON.stringify(key)}`,
    transcriptTooLong: (max: number) => `розшифровка може містити щонайбільше ${count("uk", max, "символ", "символи", "символів")}`,
    unknownOp: (op: unknown) => `невідома операція ${JSON.stringify(op)}`,
    missingMember: (fid: string, pid: string) => `сім’я ${fid} посилається на відсутній запис про людину ${pid}`,
  },

  /** The suggestions queue (worker/index.js). */
  proposals: {
    cantSuggest: "Ви не можете подавати пропозиції в цьому дереві.",
    kindInvalid: "У полі kind вкажіть research або edit",
    batchInvalid: "Пакет даних не пройшов перевірку.",
    noSuch: "Пропозицію не знайдено.",
    alreadyDecided: (status: string) => `Ця пропозиція вже має статус ${status}.`,
    authorWithdraws: "Відкликати пропозицію може лише її автор.",
    editorsReview: "Розглядати пропозиції можуть лише редактори.",
    noLongerApplies: (reason: string) => `Цю пропозицію більше не можна застосувати. Причина — ${reason}`,
    treeChanged: "Під час схвалення дерево змінилося. Повторіть спробу.",
    peopleMissing: (dropped: number, missing: string[]) =>
      `У дереві більше немає ${missing.length === 1 ? "запису про цю людину" : `записів про цих людей (${missing.length})`} — ${missing.join(", ")}. У пропозиції є ${count("uk", dropped, "пункт", "пункти", "пунктів")} із цими даними. Схваліть решту пунктів або відхиліть усю пропозицію.`,
    noLongerValidates: (errors: string[]) =>
      `Пакет даних більше не проходить перевірку. ${errors.slice(0, 3).join("; ")}${errors.length > 3 ? ` (і ще ${errors.length - 3})` : ""}`,
  },

  /** To-dos and the work queue (worker/index.js). */
  todos: {
    cantAdd: "У цьому дереві ви не можете додавати завдання.",
    taskRequired: "Заповніть поле task",
    priorityInvalid: "У полі priority вкажіть high, medium або low",
    personNotVisible: "У доступних вам деревах немає такої людини.",
    editorsAssign: "Лише редактори можуть призначати завдання іншим людям.",
    noSuch: "Завдання не знайдено.",
    changed: "Хтось змінив завдання. Оновіть сторінку й повторіть спробу.",
    statusInvalid: (allowed: readonly string[]) => oneOf("status", allowed),
    agentsNeedReview: "Завершивши роботу, агенти надають завданню статус needs_review. Закриває завдання редактор.",
    statusNotAllowed: "Змінити статус може лише виконавець або редактор.",
    editorsDetails: "Змінювати деталі завдання можуть лише редактори.",
    outcomeNotAllowed: "Записати результат може лише виконавець або редактор.",
    alreadyAssigned: (who: string) => `Завдання вже має виконавця — ${who}.`,
    closed: "Завдання закрито.",
    claimedFirst: "Завдання вже взяв хтось інший.",
  },

  /** Resolving, dismissing and reopening findings (worker/index.js). */
  findings: {
    noSuch: "Знахідку не знайдено.",
    editorsResolve: "Закривати знахідки можуть лише редактори.",
    changed: "Хтось змінив знахідку. Оновіть сторінку й повторіть спробу.",
    statusInvalid: (allowed: readonly string[]) => oneOf("status", allowed),
    dismissReason: "Поясніть, чому дерево залишиться без змін. Відповідь збережеться разом зі знахідкою.",
  },

  /** History, provenance and reverting (worker/index.js, worker/audit.js). */
  history: {
    editorsFull: "Повна історія доступна лише редакторам.",
    editorsRuns: "Переглядати запуски агентів-дослідників можуть лише редактори.",
    noSuchRun: "Запуск не знайдено.",
    editorsRevert: "Скасовувати зміни можуть лише редактори.",
    noSuchChange: "Зміну не знайдено.",
    revertConflict: "Відтоді ці записи змінилися. Спершу скасуйте пізніші зміни.",
  },

  /** Comments on people and families (worker/index.js). */
  comments: {
    empty: "Коментар порожній.",
    authorOrEditorResolves: "Закрити коментар може лише його автор або редактор.",
  },

  /** Photo and document uploads (worker/index.js). */
  uploads: {
    fileType: "Завантажте файл у форматі JPEG, PNG, WebP, GIF або PDF.",
    tooLarge: "Розмір файлу не має перевищувати 20 МБ.",
    reportTooLarge: "Розмір звіту у форматі Markdown не має перевищувати 1 МБ.",
    documentType: "Виберіть attachment (вкладення) або report (звіт).",
    reportFormat: "Виберіть файл Markdown у кодуванні UTF-8 із розширенням .md або .markdown.",
    invalidMetadata: "Хибна назва файлу або заголовок.",
    nameRequired: "Укажіть назву файлу.",
    emptyFile: "Виберіть непорожній файл.",
    crossOrigin: "Завантажуйте файли через сайт родинного дерева.",
    documentsHidden: "У цьому режимі перегляду вкладення для цієї людини недоступні.",
    personRequired: "Укажіть, кого стосується файл (person).",
    tooManyPeople: "За раз файл можна прикріпити до записів щонайбільше 50 людей.",
    uploadNotOwned: "Можна прикріплювати лише файли, які ви завантажили самі.",
    addAttachment: "Додати вкладення",
    addReport: "Додати звіт",
  },

  /** One-time upload links for AI clients (worker/upload-slots.js, get_upload_link in worker/mcp.js). */
  uploadLinks: {
    putOnly: "Надішліть файл методом PUT (curl -T file '<link>').",
    invalid: "Посилання для завантаження недійсне. Його вже використали, термін дії минув або його не видавали. Запросіть нове через get_upload_link.",
    tooManyOpen: (n: number) => `У вас уже є ${count("uk", n, "невикористане посилання", "невикористані посилання", "невикористаних посилань")} для завантаження. Спершу скористайтеся частиною посилань або дочекайтеся завершення строку їхньої дії (15 хвилин).`,
    personRequired: "Укажіть, кого стосується вкладення (person).",
    how: "Щоб надіслати файл зі свого робочого середовища, виконайте наведену нижче команду один раз протягом 15 хвилин. Поки ви її не виконаєте, файл не завантажиться. Відповідь буде такою самою, як від add_attachment, а для фото — як від upload_media. Якщо замість завантаження з’являється сторінка входу або мережева помилка, можливо, власник сайту ще не відкрив /upload для завантаження за посиланням або сайт недоступний із вашого робочого середовища. Попросіть учасника завантажити файл на сторінці людини.",
  },

  /** Exports and imports (worker/index.js). */
  export: {
    editorsOnly: "Експортувати дані можуть лише редактори та власник.",
    ownerWholeDatabase: "Експортувати всю базу даних може лише власник.",
    gedcomxRequired: "Надішліть документ GEDCOM X у форматі JSON із полем persons.",
  },

  /** Relationship paths and linking yourself to a person (worker/index.js). */
  graph: {
    pickTwo: "Виберіть двох людей, яких ви бачите в дереві.",
    pickSomeone: "Виберіть людину з доступного вам дерева.",
  },

  /** Trees, views, members and grants (worker/index.js, owner only). */
  admin: {
    treeFields: "Заповніть поля name і definition",
    viewFields: "Заповніть поля name і filter",
    livingInvalid: "У полі filter.living вкажіть full, names-only, anonymous або hidden",
    grantFields: "Заповніть поля principal і tree_id",
    roleInvalid: "У полі role вкажіть editor, member або agent",
    accessGroupUnreadable: "Не вдалося прочитати дані групи Access.",
    accessGroupEmpty: "Не можна залишати групу Access порожньою.",
    accessManual: (email: string, action: "add" | "remove") =>
      `У розділі Zero Trust → Access ${action === "add" ? `додайте адресу ${email} до групи чи політики Access` : `видаліть адресу ${email} з групи чи політики Access`} для цієї програми. Щоб автоматизувати цю дію, задайте CF_API_TOKEN, CF_ACCOUNT_ID і ACCESS_GROUP_ID.`,
  },

  /** The research sites list and its credentials (worker/sites.js). */
  sites: {
    ownerOnly: "Змінювати список сайтів для досліджень може лише власник.",
    readersOnly: "Список сайтів для досліджень доступний лише редакторам та агентам-дослідникам.",
    invalidMetadata: "Хибна назва файлу або заголовок.",
    nameRequired: "Заповніть поле name",
    urlInvalid: "У полі url вкажіть адресу сайту, що починається з https:// або http://",
    searchUrlInvalid: "Значення search_url має починатися з https:// або http://",
    searchUrlPlaceholder: "У search_url потрібен хоча б один із шаблонів {given}, {surname}, {birth_year} або {place}",
    domainInvalid: (domain: string) => `У полі domains замість ${JSON.stringify(domain)} вкажіть ім’я хоста, наприклад example.org`,
    accessInvalid: (allowed: readonly string[]) => oneOf("access", allowed),
    qualityInvalid: (allowed: readonly string[]) => oneOf("source_quality", allowed),
    sortNumber: "У полі sort вкажіть число",
    idInvalid: "У полі id дозволено лише малі літери, цифри й дефіси",
    idTaken: (id: string) => `Сайт з ідентифікатором ${id} уже існує.`,
    noSuch: "Сайт для досліджень не знайдено.",
    credentialKind: (allowed: readonly string[]) =>
      `${oneOf("kind", allowed)}. Агенти використовують лише ключі API або HTTP-автентифікацію. Якщо на сайт потрібно входити через браузер, агент залишить вам завдання.`,
    headerName: "У полі name вкажіть назву HTTP-заголовка, наприклад X-Api-Key або Authorization",
    headerForbidden: (name: string) => `Заголовок ${name} використовувати не можна. Агентам заборонено надсилати файли cookie та заголовки з’єднання як облікові дані.`,
    headerValue: "Заповніть поле value (один рядок, до 4000 символів)",
    queryName: "У полі name вкажіть назву параметра URL, наприклад api_key",
    queryValue: "Заповніть поле value (один рядок, до 2000 символів)",
    usernameRequired: "Заповніть поле username без двокрапок",
    passwordRequired: "Заповніть поле password",
    noCredential: "Для цього сайту немає збережених облікових даних.",
  },

  /** Cloud research runs, profiles, quality reviews, stories, library and relatives (worker/agent/routes.js). */
  agentRuns: {
    editorsOnly: "Запускати агентів-дослідників можуть лише редактори.",
    notSetUp: "Агентів-дослідників ще не налаштовано. Додайте їх до збірки Worker (npm run build:agents) і розгорніть її. Див. docs/agents/operations.md → Cloud research agents.",
    kindInvalid: "У полі kind вкажіть research, quality, story, library або relatives",
    todoClosed: "Це завдання закрито.",
    todoBusy: "Агент-дослідник уже працює над цим завданням.",
    todoAssigned: (who: string) => `Виконавець завдання — ${who}. Спершу скасуйте призначення.`,
    personNotInTree: "Цієї людини немає в дереві.",
    livingNotResearched: "У вашому режимі перегляду дерева дані цієї людини приховано, тому розпочати дослідження про неї не можна.",
    needTarget: "Укажіть завдання, виберіть людину або опишіть, що потрібно дослідити.",
    todoChanged: "Тим часом хтось змінив завдання. Оновіть сторінку й повторіть спробу.",
    runNotStarted: (reason: string) => `Не вдалося запустити агента: ${reason}`,
    reviewNotStarted: (reason: string) => `Не вдалося розпочати перевірку: ${reason}`,
    noSuchRun: "Запуск не знайдено.",
    finished: "Цей запуск уже завершено.",
    profileLiving: "У вашому режимі перегляду дерева дані цієї людини приховано, тому створити профіль не можна.",
    nothingToReview: "За таких налаштувань немає відкритих пунктів для перевірки.",
    qualityOnly: "Можна застосувати лише результати перевірки якості даних.",
    reviewNotFinished: "Дочекайтеся завершення перевірки.",
    storyMode: "У полі mode вкажіть review або draft",
    noSuchStory: "Історію не знайдено.",
    storyPeople: "Виберіть, про кого буде історія.",
    notInTree: (id: string) => `У цьому дереві немає запису ${id}.`,
    storyLiving: (name: string) => `У вашому режимі перегляду дерева дані запису «${name}» приховано. Цю людину можна згадати на ім’я, але не можна присвячувати їй історію.`,
    libraryN: (max: number) => `У полі n вкажіть число від 0 до ${max}`,
    libraryEmpty: "Немає ні історій для перевірки, ні кандидатів для нових історій.",
    relativesPerson: "Укажіть, чиїх родичів потрібно знайти (person).",
    relativesLiving: "У вашому режимі перегляду дерева дані цієї людини приховано, тому шукати її родичів не можна.",
  },

  /** The page assistant's HTTP routes (worker/agent/chat-routes.js). */
  chat: {
    editorsOnly: "Помічник доступний лише редакторам.",
    notSetUp: "Помічника ще не налаштовано. Агентів не включено до збірки цього Worker. Див. docs/agents/operations.md → Page assistant.",
    noSuchChat: "Чат не знайдено.",
    noSuchChange: "Зміну не знайдено.",
    saySomething: "Напишіть повідомлення.",
    tooLong: (max: number) => `Повідомлення може містити щонайбільше ${count("uk", max, "символ", "символи", "символів")}.`,
    undoAppliedOnly: "Скасувати можна лише вже застосовану зміну.",
    editGone: "Цієї правки більше немає в історії змін.",
    undoConflict: "Відтоді ці записи змінилися. Спершу скасуйте пізніші зміни.",
    alreadyDecided: (status: string) => `Ця зміна вже має статус ${status}.`,
    cantApply: (reason: string) => `Цю зміну більше не можна застосувати. Причина — ${reason}`,
    alreadyInTree: "ці відомості вже є в дереві",
    changedMeanwhile: "Тим часом хтось змінив ці записи. Попросіть помічника перевірити їх ще раз.",
    files: {
      targetRequired: "Укажіть людину чи джерело або відкрийте відповідну сторінку.",
      notVisible: "Цей запис або файл недоступний у вашому режимі перегляду дерева.",
      external: "Посилання веде за межі приватного сховища медіафайлів. Вміст не прочитано.",
      unavailable: "На цьому сайті неможливо читати файли такого формату.",
      missing: "Файл зазначено в записі, але його немає в приватному сховищі медіафайлів.",
      tooLarge: "Помічник не може переглядати файли розміром понад 8 МіБ.",
      noText: "Не знайдено вмісту, який можна прочитати.",
      unreadable: "Не вдалося прочитати файл.",
      scan: "Не вдалося видобути текст із PDF. Якщо це скан, прикріпіть потрібну сторінку як зображення або додайте розшифровку.",
      unsupported: "Помічник не може прочитати файл такого формату. Прикріпіть зображення, PDF із можливістю пошуку в тексті, текстовий звіт або офісний документ підтримуваного формату.",
      imageOffset: "Зображення зчитуються повністю. Щоб розглянути окрему частину, укажіть її в параметрі focus.",
      budget: "Денний бюджет помічника на ШІ вичерпано.",
    },
    /** Notices in the conversation when a reply was stopped or failed. */
    stopped: "Зупинено.",
    replyFailed: "Помічнику не вдалося відповісти. Повторіть спробу. Якщо помилка повториться, перевірте журнали Worker.",
  },

  /** Research batch validation (worker/research.js validateBatch); `at` is where in the batch, e.g. findings[0]. */
  batch: {
    notObject: "batch має бути об’єктом JSON",
    objectsRequired: (key: string) => `поле ${key} має містити список об’єктів`,
    peopleArray: (key: string) => `поле ${key}.people має містити список ідентифікаторів людей`,
    missingPerson: (at: string) => `${at}: не вказано людину (person)`,
    personNotInTree: (at: string, id: unknown) => `${at}: у цьому дереві немає людини з ідентифікатором ${JSON.stringify(id)}`,
    noSources: (at: string) => `${at}: немає джерел (sources). Кожне твердження потребує посилання на джерело`,
    sourceTitle: (at: string, j: number) => `${at}.sources[${j}]: не вказано назву (title)`,
    sourceWhere: (at: string, j: number) => `${at}.sources[${j}]: укажіть посилання (url) або поясніть у примітці (note), де знайти запис`,
    findingKind: (at: string, allowed: readonly string[]) => `${at}: ${oneOf("kind", allowed)}`,
    confidence: (at: string) => `${at}: у полі confidence вкажіть high, medium або low`,
    emptyFinding: (at: string) => `${at}: поле finding порожнє`,
    factId: (at: string) => `${at}: у полі fact вкажіть ідентифікатор факту, наприклад e3 (подія) або n1 (ім’я)`,
    proposedOps: (at: string) => `${at}: у полі proposed_ops вкажіть список операцій редагування`,
    proposedDelete: (at: string) => `${at}: операції в proposed_ops не можуть видаляти людей`,
    resolutionSet: (at: string) => `${at}: поле resolution заповнюють редактори. Не додавайте його до результатів дослідження`,
    peopleStatus: (at: string, allowed: readonly string[]) => `${at}: ${oneOf("status", allowed)}`,
    missingTitle: (at: string) => `${at}: не вказано заголовок (title)`,
    missingSlug: (at: string) => `${at}: не вказано ідентифікатор історії (slug)`,
    emptyBody: (at: string) => `${at}: немає тексту історії (body)`,
    keepCitations: (at: string) => `${at}: немає джерел (sources). Збережіть посилання на джерела з історії`,
    todoPriority: (at: string) => `${at}: у полі priority вкажіть high, medium або low`,
    missingTask: (at: string) => `${at}: не вказано текст завдання (task)`,
    todoDoneId: (at: string) => `${at}: укажіть ідентифікатор завдання (id) або його текст (task)`,
    logResult: (at: string) => `${at}: у полі result вкажіть found, nil або inconclusive`,
    logSearched: (at: string) => `${at}: у полі searched вкажіть, де проводили пошук (колекція, сайт чи архів)`,
    noMedia: "media: наразі фотографії може прикріплювати лише власник. Через пакет дослідження це зробити неможливо",
  },

  /** Editing stories directly (worker/stories.js). */
  stories: {
    editorsOnly: "Писати й змінювати історії безпосередньо можуть лише редактори. Надішліть історію як пропозицію.",
    noSuch: (slug: string) => `У цьому дереві немає доступної вам для редагування історії «${slug}».`,
    changed: "Відколи ви відкрили історію, вона змінилася. Оновіть сторінку й повторіть спробу.",
    bodyRequired: "Додайте текст історії.",
    invalid: "Історія не пройшла перевірку.",
  },

  /** The MCP server (worker/mcp.js): JSON-RPC errors and tool errors an AI client shows its user. */
  mcp: {
    tooLargeToEmbed: "Файл не включено до відповіді, оскільки його розмір перевищує 8 МБ. Учасник може ввійти на сайт і відкрити файл за посиланням download_url.",
    imageTooLarge: "Зображення завелике для ШІ-клієнта, а зменшити його тут не вдалося. Учасник може ввійти на сайт і відкрити зображення за посиланням download_url.",
    imageScaled: (original: { width: number; height: number } | null | undefined) =>
      `Зображення зменшено до розміру, який підтримує ШІ-клієнт${original ? ` (оригінал — ${original.width}×${original.height} пікс.)` : ""}. Після входу на сайт учасник може відкрити оригінал за посиланням download_url.`,
    cards: {
      title: "Записи родинного дерева",
      open: "Відкрити в родинному дереві",
      loading: "Завантаження записів…",
      empty: "У цьому результаті немає пов’язаних записів.",
      failed: "Не вдалося завантажити записи.",
      cancelled: "Запит скасовано.",
      unavailable: "У цій програмі не вдалося завантажити картки. Записи з посиланнями на сайт є у відповіді.",
      suggestion: (id: number) => `Пропозиція №${id}`,
      run: (id: string) => `Запуск агента ${id}`,
      todo: (id: number) => `Завдання №${id}`,
      report: "Звіт",
      attachment: "Вкладення",
      photo: "Фото або скан",
    },
    resourceNotFound: "Ресурс MCP не знайдено.",
    requestTooLarge: "Запит MCP завеликий.",
    parseError: "Помилка розбору. Тіло запиту має містити повідомлення JSON-RPC 2.0.",
    invalidRequest: "Некоректний запит. Очікувався запит JSON-RPC 2.0.",
    unknownMethod: (m: string) => `Метод не знайдено: ${m}`,
    unknownTool: (t: string) => `Невідомий інструмент: ${t}`,
    toolNotAllowed: (t: string) => `Для виклику ${t} потрібна роль, якої ви не маєте в жодному дереві.`,
    badArguments: (detail: string) => `Хибні аргументи: ${detail}`,
    missing: (field: string) => `Заповніть поле ${field}.`,
    notInTree: (id: string) => `Запису ${id} немає в цьому дереві або його приховано у вашому режимі перегляду.`,
    noStory: (slug: string) => `У вашому режимі перегляду дерева немає історії «${slug}».`,
    badOrigin: "Запити до сервера MCP із цього сайту заборонено.",
    postOnly: "Сервер MCP приймає запити JSON-RPC методом POST (Streamable HTTP без потоку SSE).",
    mediaTooLarge: (mb: number) => `Розмір файлу перевищує ${mb} МБ. Передати його через MCP неможливо. Відкрийте файл на сайті.`,
    badBase64: "Поле data_base64 містить некоректні дані у форматі base64.",
    oneSource: "Передайте файл в один із двох способів — через url або data_base64.",
    badUrl: "У полі url вкажіть загальнодоступне посилання https на файл з іншого сайту. Файл має бути доступним без входу.",
    urlFailed: (status: number) => `Не вдалося завантажити файл за адресою з поля url (HTTP ${status}). Якщо потрібен вхід, завантажте файл у своє робоче середовище й скористайтеся get_upload_link.`,
    urlUnreachable: "Не вдалося завантажити файл за адресою з поля url. Якщо потрібен вхід, завантажте файл у своє робоче середовище й скористайтеся get_upload_link.",
    transcriptReason: "Дослівна розшифровка файлу",
    transcriptAfterReview: "Розшифровку ще не збережено. Вкладення очікує на перевірку. Після схвалення додайте розшифровку за допомогою set_transcript.",
    failed: (status: number, msg: string) => `${msg} (HTTP ${status})`,
  },

  /** Encryption key setup for research site credentials (worker/secrets.js). */
  secrets: {
    keyHelp,
    keyMissing: `Не вдалося зберегти облікові дані. Змінну SITE_CREDENTIALS_KEY не задано. ${keyHelp}`,
    keyInvalid: `Ключ SITE_CREDENTIALS_KEY має містити 32 байти в кодуванні base64. ${keyHelp}`,
  },
} as const;
