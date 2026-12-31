// User-facing text: api. See strings/index.ts for the conventions.
// The messages the Worker's API returns ({ error } and validation lists); the site shows them as they are.
import { count } from "../format.ts";

const oneOf = (field: string, allowed: readonly string[]): string => `Los valores admitidos para ${field} son ${allowed.join(", ")}`;

/** The SITE_CREDENTIALS_KEY setup steps. */
const keyHelp = "Configura SITE_CREDENTIALS_KEY en el Worker (32 bytes aleatorios en base64) y vuelve a intentarlo.\n"
  + "  openssl rand -base64 32\n"
  + "  npx wrangler secret put SITE_CREDENTIALS_KEY --name family-tree";

export const api = {
  /** Setup and request-level errors (worker/index.js, worker/bundle.js). */
  http: {
    noDatabase: "Falta el enlace de D1 con el nombre DB. Consulta README → Deploy.",
    internalError: "Error interno",
    notFound: "No se encontró el recurso",
    notFoundDot: "No se encontró el recurso.",
    bodyNotJson: "Envía un objeto JSON.",
    crossOrigin: "Haz los cambios desde el sitio del árbol familiar.",
    noMediaBinding: "Falta el enlace de R2 con el nombre MEDIA.",
    badMediaKey: "Clave no válida",
    emptyDatabase: "La base de datos está vacía. Ejecuta la importación inicial una sola vez (README → Deploy).",
  },

  /** Signing in and who may see what (worker/auth.js, worker/index.js, worker/audit.js). */
  auth: {
    invalidLocale: "Elige uno de los idiomas disponibles.",
    localeForbidden: "Solo los miembros pueden guardar su idioma.",
    accessNotConfigured: "Cloudflare Access no está configurado. No se mostrarán los datos familiares hasta que configures ACCESS_TEAM_DOMAIN y ACCESS_AUD.",
    notSignedIn: "No has iniciado sesión a través de Cloudflare Access.",
    invalidToken: (detail: string) => `Token de Access no válido: ${detail}`,
    noTreeAccess: "No tienes acceso a este árbol.",
    noTreesShared: "Aún no han compartido ningún árbol familiar contigo. Pide una invitación al propietario.",
    ownerOnly: "Solo el propietario tiene acceso.",
    ownerOnlyPreview: "Solo el propietario puede obtener una vista previa de cómo ven el árbol los demás.",
  },

  /** Direct edits, edit previews and their scope checks (worker/index.js). */
  edit: {
    opsRequired: "payload.ops debe ser una lista con al menos un elemento",
    personNotVisible: (id: string) => `La persona ${id} no figura en ningún árbol al que tengas acceso.`,
    nameOnly: (id: string) => `Solo puedes ver el nombre de la persona ${id}. No puedes modificar sus datos.`,
    familyNotVisible: (id: string) => `La familia ${id} no figura en ningún árbol al que tengas acceso.`,
    sourceNotVisible: (id: string) => `La fuente ${id} no figura en ningún árbol al que tengas acceso.`,
    sourceCitedOutsidePeople: "También hay registros de personas fuera de la parte visible del árbol que citan esta fuente. Consulta al propietario.",
    sourceCitedOutsideFamilies: "También hay registros de familias fuera de la parte visible del árbol que citan esta fuente. Consulta al propietario.",
    agentsSuggest: "Los agentes solo pueden proponer cambios (POST /api/proposals con \"edit\" en el campo kind).",
    editorsOnly: "Solo los editores pueden modificar el árbol directamente. Elige «Sugerir un cambio».",
    personStatusHidden: "El estado de la investigación sobre esta persona no está disponible en esta vista.",
    reasonRequired: "Indica el motivo (reason). Se guardará en el historial.",
    conflict: "Alguien modificó el registro mientras lo editabas. Vuelve a cargar la página e inténtalo de nuevo.",
    cantEditOrSuggest: "En este árbol no puedes hacer ni proponer cambios.",
  },

  /** OpError messages from the edit engine (worker/ops.js). */
  ops: {
    /** Prefix for an error in one op of a list (1-based). */
    atOp: (n: number, message: string) => `Operación ${n}: ${message}`,
    opsRequired: "ops debe ser una lista con al menos un elemento",
    tooMany: "demasiadas operaciones en una sola edición (máximo 500)",
    noPerson: (id: unknown) => `no existe la persona ${JSON.stringify(id)}`,
    noFamily: (id: unknown) => `no existe la familia ${JSON.stringify(id)}`,
    entityInvalid: "entity debe ser \"person\" o \"family\"",
    noFact: (what: string, fid: unknown) => `no existe ${what === "event" ? "el evento" : what === "name" ? "el nombre" : "el hecho"} ${JSON.stringify(fid)}`,
    eventNeedsType: "indica el tipo de evento (type)",
    citationEmpty: "la cita necesita un identificador de fuente (source), un título (title), un enlace (url) o una nota (note)",
    personalTitle: "Conocimiento personal",
    personalNotForAgents: "solo una persona puede citar lo que sabe de primera mano. Los agentes no pueden hacerlo",
    settledBy: {
      sex: "la corrección del sexo",
      merge: "la fusión de registros",
      familyDelete: "la eliminación de la familia",
    },
    settledNote: (why: string) => `El hallazgo se resolvió automáticamente. Con este cambio se completó ${why} que se solicitaba.`,
    noSource: (id: unknown) => `no existe la fuente ${JSON.stringify(id)}`,
    citationUrl: "el campo url de la cita debe empezar por http(s)://",
    citationEnum: (field: string, allowed: readonly string[]) => oneOf(`el campo ${field} de la cita`, allowed),
    mediaType: (allowed: readonly string[]) => oneOf("el tipo de archivo multimedia (type)", allowed),
    nameEmpty: "indica el nombre o los apellidos",
    personExists: (id: string) => `la persona ${id} ya existe`,
    personSetRequired: "person.update requiere un objeto set con al menos un campo",
    personSetUnknown: (fields: readonly string[]) => `campos desconocidos del objeto set en person.update: ${fields.join(", ")}`,
    personStatus: (allowed: readonly string[]) => oneOf("research_status", allowed),
    personStatusNote: "status_note debe ser texto o null",
    personNeedsName: "person.create requiere al menos un nombre",
    sexInvalid: "sex debe ser M, F o U",
    unlinkFirst: "primero desvincula a esta persona de todas sus familias",
    samePerson: "keep y drop se refieren a la misma persona",
    keepOneName: "la persona debe conservar al menos un nombre",
    reviewStatus: "status debe ser unverified, verified o disputed",
    noCitation: (index: number, fid: string) => `el hecho ${fid} no tiene ninguna cita en el índice ${index}`,
    verifyNeedsSource: "para verificar un hecho debes citar al menos una fuente",
    noCitationAtIndex: "no hay ninguna cita en ese índice",
    familyExists: (id: string) => `la familia ${id} ya existe`,
    familyNeedsMember: "la familia debe tener al menos un miembro",
    roleInvalid: "role debe ser \"husband\" o \"wife\"",
    sameFamily: "keep y drop se refieren a la misma familia",
    spousesDiffer: (role: string) => `${role === "husband" ? "los maridos" : "las esposas"} no coinciden. Primero fusiona los registros de esas personas`,
    sourceNeedsData: "source.upsert requiere el objeto data",
    sourceNeedsTitle: "indica el título de la fuente (title)",
    sourceType: (allowed: readonly string[]) => oneOf("el tipo de fuente (type)", allowed),
    sourceUrl: "el campo url de la fuente debe empezar por http(s)://",
    sameSource: "keep y drop se refieren a la misma fuente",
    sourceStillCited: (id: string, n: number) => `la fuente ${id} aún se cita ${count("es", n, "vez", "veces")}. Fusiónala con otra fuente`,
    fileKey: "file debe ser una clave de R2 del tipo uploads/…",
    noMedia: (file: unknown) => `esta persona no tiene ninguna foto ni documento con la clave ${JSON.stringify(file)}`,
    mediaPlaces: (max: number) => `puedes indicar hasta ${count("es", max, "lugar adicional", "lugares adicionales")} por foto o documento`,
    placeKey: "la clave del lugar (key) admite hasta 64 letras minúsculas, dígitos y guiones, como leeds o fenwick-row-14",
    placeName: "indica el nombre del lugar (name)",
    placeCoord: (f: string, lim: number) => `${f === "lat" ? "la latitud (lat)" : "la longitud (lng)"} debe ser un número entre -${lim} y ${lim}`,
    placeTexts: (max: number) => `cada lugar admite hasta ${count("es", max, "variante escrita", "variantes escritas")} en los registros`,
    placeNew: "indica las coordenadas del lugar (lat y lng) o el lugar que lo contiene para usar sus coordenadas",
    placeCoordPair: "indica tanto lat como lng o deja ambos campos en blanco",
    placeType: (allowed: readonly string[]) => oneOf("el tipo de lugar (type)", allowed),
    placeCycle: "un lugar no puede estar dentro de sí mismo",
    placeDepth: (max: number) => `los lugares se pueden anidar hasta ${count("es", max, "nivel", "niveles")} de profundidad`,
    placeNames: (max: number) => `cada lugar admite hasta ${count("es", max, "nombre alternativo", "nombres alternativos")}`,
    placeYear: "en los campos from y to del nombre indica años, como 1919",
    samePlace: "keep y drop se refieren al mismo lugar",
    placeMergeInside: "no puedes fusionar un lugar con otro que esté dentro de él",
    placeHasChildren: (n: number) => `dentro hay ${count("es", n, "lugar", "lugares")}. Primero ${n === 1 ? "muévelo o elimínalo" : "muévelos o elimínalos"}`,
    placeLinked: (n: number) => `hay ${count("es", n, "hecho vinculado", "hechos vinculados")} a este lugar. Fusiónalo con otro lugar`,
    noPlace: (key: string) => `no existe el lugar con la clave ${JSON.stringify(key)}`,
    transcriptTooLong: (max: number) => `la transcripción puede tener hasta ${count("es", max, "carácter", "caracteres")}`,
    unknownOp: (op: unknown) => `operación desconocida ${JSON.stringify(op)}`,
    missingMember: (fid: string, pid: string) => `la familia ${fid} hace referencia a la persona ${pid}, que no existe`,
  },

  /** The suggestions queue (worker/index.js). */
  proposals: {
    cantSuggest: "No puedes hacer sugerencias en este árbol.",
    kindInvalid: "kind debe ser research o edit",
    batchInvalid: "El lote de datos no pasó la validación.",
    noSuch: "No se encontró la sugerencia.",
    alreadyDecided: (status: string) => `La sugerencia ya tiene el estado ${status}.`,
    authorWithdraws: "Solo quien hizo la sugerencia puede retirarla.",
    editorsReview: "Solo los editores pueden revisar sugerencias.",
    noLongerApplies: (reason: string) => `Ya no se puede aplicar esta sugerencia. ${reason}`,
    treeChanged: "El árbol cambió durante la aprobación. Vuelve a intentarlo.",
    peopleMissing: (dropped: number, missing: string[]) =>
      `Hay ${count("es", dropped, "elemento relacionado", "elementos relacionados")} con ${count("es", missing.length, "persona que ya no figura", "personas que ya no figuran")} en el árbol (${missing.join(", ")}). Aprueba el resto o rechaza la sugerencia.`,
    noLongerValidates: (errors: string[]) =>
      `El lote de datos ya no pasa la validación. ${errors.slice(0, 3).join("; ")}${errors.length > 3 ? ` (y ${errors.length - 3} más)` : ""}`,
  },

  /** To-dos and the work queue (worker/index.js). */
  todos: {
    cantAdd: "No puedes añadir tareas a este árbol.",
    taskRequired: "El campo task es obligatorio",
    priorityInvalid: "priority debe ser high, medium o low",
    personNotVisible: "Esta persona no figura en ningún árbol al que tengas acceso.",
    editorsAssign: "Solo los editores pueden asignar tareas a otras personas.",
    noSuch: "No se encontró la tarea.",
    changed: "Alguien modificó esta tarea. Vuelve a cargar la página e inténtalo de nuevo.",
    statusInvalid: (allowed: readonly string[]) => oneOf("status", allowed),
    agentsNeedReview: "Al terminar su trabajo, los agentes pasan la tarea al estado needs_review. Un editor se encarga de cerrarla.",
    statusNotAllowed: "Solo la persona asignada o un editor pueden cambiar el estado.",
    editorsDetails: "Solo los editores pueden modificar los detalles de una tarea.",
    outcomeNotAllowed: "Solo la persona asignada o un editor pueden registrar el resultado.",
    alreadyAssigned: (who: string) => `La tarea ya está asignada a ${who}.`,
    closed: "Esta tarea está cerrada.",
    claimedFirst: "Otra persona se hizo cargo de la tarea antes que tú.",
  },

  /** Resolving, dismissing and reopening findings (worker/index.js). */
  findings: {
    noSuch: "No se encontró el hallazgo.",
    editorsResolve: "Solo los editores pueden resolver hallazgos.",
    changed: "Alguien modificó este hallazgo. Vuelve a cargar la página e inténtalo de nuevo.",
    statusInvalid: (allowed: readonly string[]) => oneOf("status", allowed),
    dismissReason: "Explica por qué el árbol se queda como está. El motivo se guardará junto con el hallazgo.",
  },

  /** History, provenance and reverting (worker/index.js, worker/audit.js). */
  history: {
    editorsFull: "Solo los editores pueden ver el historial completo.",
    editorsRuns: "Solo los editores pueden ver las ejecuciones de los agentes de investigación.",
    noSuchRun: "No se encontró la ejecución.",
    editorsRevert: "Solo los editores pueden revertir cambios.",
    noSuchChange: "No se encontró el cambio.",
    revertConflict: "Estos registros han cambiado desde entonces. Revierte primero los cambios posteriores.",
  },

  /** Comments on people and families (worker/index.js). */
  comments: {
    empty: "El comentario está vacío.",
    authorOrEditorResolves: "Solo quien escribió el comentario o un editor pueden marcarlo como resuelto.",
  },

  /** Photo and document uploads (worker/index.js). */
  uploads: {
    fileType: "Sube un archivo JPEG, PNG, WebP, GIF o PDF.",
    tooLarge: "El tamaño máximo de cada archivo es de 20 MB.",
    reportTooLarge: "El tamaño máximo de los informes en Markdown es de 1 MB.",
    documentType: "Elige attachment (archivo adjunto) o report (informe).",
    reportFormat: "Elige un archivo Markdown en UTF-8 con la extensión .md o .markdown.",
    invalidMetadata: "El nombre del archivo o el título no es válido.",
    nameRequired: "Indica el nombre del archivo.",
    emptyFile: "Elige un archivo que contenga datos.",
    crossOrigin: "Sube los archivos desde el sitio del árbol familiar.",
    documentsHidden: "Los archivos adjuntos de esta persona no están disponibles en esta vista.",
    personRequired: "Indica a quién se refiere el archivo (person).",
    tooManyPeople: "Puedes adjuntar un archivo a un máximo de 50 personas a la vez.",
    uploadNotOwned: "Solo puedes adjuntar archivos que hayas subido tú.",
    addAttachment: "Añadir un archivo adjunto",
    addReport: "Añadir un informe",
  },

  /** One-time upload links for AI clients (worker/upload-slots.js, get_upload_link in worker/mcp.js). */
  uploadLinks: {
    putOnly: "Envía el archivo con PUT (curl -T file '<link>').",
    invalid: "Este enlace de subida no funciona. Ya se usó, ha caducado o nunca se emitió. Solicita otro con get_upload_link.",
    tooManyOpen: (n: number) => `Ya tienes ${count("es", n, "enlace de subida sin usar", "enlaces de subida sin usar")}. Utiliza alguno o espera a que caduque (15 minutos).`,
    personRequired: "Indica a quién se refiere el archivo adjunto (person).",
    how: "Para enviar el archivo desde tu espacio de trabajo, ejecuta el siguiente comando una sola vez en los próximos 15 minutos. El archivo no se subirá hasta que lo ejecutes. La respuesta será la misma que devuelve add_attachment o, si es una foto, upload_media. Si aparece una página de inicio de sesión o un error de red, es posible que el propietario aún no haya habilitado /upload para estos enlaces o que tu espacio de trabajo no tenga acceso al sitio. Pide al miembro que suba el archivo desde la página de la persona.",
  },

  /** Exports and imports (worker/index.js). */
  export: {
    editorsOnly: "Solo los editores y el propietario pueden exportar datos.",
    ownerWholeDatabase: "Solo el propietario puede exportar la base de datos completa.",
    gedcomxRequired: "Envía un documento GEDCOM X en formato JSON con el campo persons.",
  },

  /** Relationship paths and linking yourself to a person (worker/index.js). */
  graph: {
    pickTwo: "Elige a dos personas que puedas ver en el árbol.",
    pickSomeone: "Elige a alguien de un árbol al que tengas acceso.",
  },

  /** Trees, views, members and grants (worker/index.js, owner only). */
  admin: {
    treeFields: "Los campos name y definition son obligatorios",
    viewFields: "Los campos name y filter son obligatorios",
    livingInvalid: "filter.living debe ser full, names-only, anonymous o hidden",
    grantFields: "Los campos principal y tree_id son obligatorios",
    roleInvalid: "role debe ser editor, member o agent",
    accessGroupUnreadable: "No se pudieron leer los datos del grupo de Access.",
    accessGroupEmpty: "No se puede dejar vacío el grupo de Access.",
    accessManual: (email: string, action: "add" | "remove") =>
      `En Zero Trust → Access, ${action === "add" ? `añade ${email} al grupo o a la política` : `elimina ${email} del grupo o de la política`} de Access de esta aplicación. Para automatizarlo, configura CF_API_TOKEN, CF_ACCOUNT_ID y ACCESS_GROUP_ID.`,
  },

  /** The research sites list and its credentials (worker/sites.js). */
  sites: {
    ownerOnly: "Solo el propietario puede modificar los sitios de investigación.",
    readersOnly: "Solo los editores y los agentes de investigación pueden ver los sitios de investigación.",
    invalidMetadata: "El nombre del archivo o el título no es válido.",
    nameRequired: "El campo name es obligatorio",
    urlInvalid: "url debe contener la dirección del sitio y empezar por https:// o http://",
    searchUrlInvalid: "search_url debe empezar por https:// o http://",
    searchUrlPlaceholder: "search_url debe incluir al menos uno de los marcadores {given}, {surname}, {birth_year} o {place}",
    domainInvalid: (domain: string) => `En domains, sustituye ${JSON.stringify(domain)} por un nombre de host, como example.org`,
    accessInvalid: (allowed: readonly string[]) => oneOf("access", allowed),
    qualityInvalid: (allowed: readonly string[]) => oneOf("source_quality", allowed),
    sortNumber: "sort debe ser un número",
    idInvalid: "id solo admite letras minúsculas, dígitos y guiones",
    idTaken: (id: string) => `Ya existe un sitio con el identificador ${id}.`,
    noSuch: "No se encontró el sitio de investigación.",
    credentialKind: (allowed: readonly string[]) =>
      `${oneOf("kind", allowed)}. Los agentes solo usan claves de API o autenticación HTTP. Si el sitio requiere iniciar sesión desde un navegador, te dejarán una tarea.`,
    headerName: "name debe ser el nombre de una cabecera HTTP, como X-Api-Key o Authorization",
    headerForbidden: (name: string) => `No puedes usar ${name}. Los agentes no pueden enviar cookies ni cabeceras de conexión como credenciales.`,
    headerValue: "El campo value es obligatorio (una sola línea de hasta 4000 caracteres)",
    queryName: "name debe ser el nombre de un parámetro de la URL, como api_key",
    queryValue: "El campo value es obligatorio (una sola línea de hasta 2000 caracteres)",
    usernameRequired: "El campo username es obligatorio y no admite dos puntos",
    passwordRequired: "El campo password es obligatorio",
    noCredential: "No hay credenciales guardadas para este sitio.",
  },

  /** Cloud research runs, profiles, quality reviews, stories, library and relatives (worker/agent/routes.js). */
  agentRuns: {
    editorsOnly: "Solo los editores pueden ejecutar agentes de investigación.",
    notSetUp: "Los agentes de investigación aún no están configurados. Inclúyelos en la compilación del Worker (npm run build:agents) y despliégalo. Consulta docs/agents/operations.md → Cloud research agents.",
    kindInvalid: "kind debe ser research, quality, story, library o relatives",
    todoClosed: "Esta tarea está cerrada.",
    todoBusy: "Ya hay un agente de investigación trabajando en esta tarea.",
    todoAssigned: (who: string) => `La tarea está asignada a ${who}. Primero quita la asignación.`,
    personNotInTree: "Esta persona no figura en el árbol.",
    livingNotResearched: "Los datos de esta persona son privados en tu vista del árbol, así que no puedes investigarla desde aquí.",
    needTarget: "Indica una tarea, elige a una persona o describe qué hay que investigar.",
    todoChanged: "Alguien modificó la tarea mientras tanto. Vuelve a cargar la página e inténtalo de nuevo.",
    runNotStarted: (reason: string) => `No se pudo iniciar la ejecución: ${reason}`,
    reviewNotStarted: (reason: string) => `No se pudo iniciar la revisión: ${reason}`,
    noSuchRun: "No se encontró la ejecución.",
    finished: "Esta ejecución ya terminó.",
    profileLiving: "Los datos de esta persona son privados en tu vista del árbol, así que no puedes redactar su perfil desde aquí.",
    nothingToReview: "Con estas opciones no hay elementos pendientes de revisión.",
    qualityOnly: "Solo puedes aplicar los resultados de una revisión de calidad de los datos.",
    reviewNotFinished: "Espera a que termine la revisión.",
    storyMode: "mode debe ser review o draft",
    noSuchStory: "No se encontró la historia.",
    storyPeople: "Elige de quién tratará la historia.",
    notInTree: (id: string) => `El registro ${id} no figura en este árbol.`,
    storyLiving: (name: string) => `Los datos de ${name} son privados en tu vista del árbol. Puedes mencionar su nombre, pero la historia no puede centrarse en esta persona.`,
    libraryN: (max: number) => `n debe estar entre 0 y ${max}`,
    libraryEmpty: "No hay historias que revisar ni candidatos para otras nuevas.",
    relativesPerson: "Indica de quién quieres buscar familiares (person).",
    relativesLiving: "Los datos de esta persona son privados en tu vista del árbol, así que no puedes buscar a sus familiares desde aquí.",
  },

  /** The page assistant's HTTP routes (worker/agent/chat-routes.js). */
  chat: {
    editorsOnly: "El asistente solo está disponible para los editores.",
    notSetUp: "El asistente aún no está configurado. Esta compilación del Worker no incluye los agentes. Consulta docs/agents/operations.md → Page assistant.",
    noSuchChat: "No se encontró el chat.",
    noSuchChange: "No se encontró el cambio.",
    saySomething: "Escribe un mensaje.",
    tooLong: (max: number) => `El mensaje puede tener hasta ${count("es", max, "carácter", "caracteres")}.`,
    undoAppliedOnly: "Solo puedes deshacer cambios que ya se hayan aplicado.",
    editGone: "Esta edición ya no figura en el historial.",
    undoConflict: "Estos registros han cambiado desde entonces. Deshaz primero los cambios posteriores.",
    alreadyDecided: (status: string) => `El cambio ya tiene el estado ${status}.`,
    cantApply: (reason: string) => `Ya no se puede aplicar este cambio. ${reason}`,
    alreadyInTree: "esta información ya figura en el árbol",
    changedMeanwhile: "Alguien modificó estos registros mientras tanto. Pide al asistente que vuelva a revisarlos.",
    files: {
      targetRequired: "Indica el registro de una persona o de una fuente, o abre la página correspondiente.",
      notVisible: "Este registro o archivo no está disponible en tu vista del árbol.",
      external: "La referencia apunta fuera del almacenamiento privado de archivos multimedia. No se leyó su contenido.",
      unavailable: "La lectura de archivos de este formato no está disponible en este sitio.",
      missing: "El archivo figura en el registro, pero falta en el almacenamiento privado de archivos multimedia.",
      tooLarge: "El asistente no puede examinar archivos de más de 8 MiB.",
      noText: "No se encontró contenido legible.",
      unreadable: "No se pudo leer el archivo.",
      scan: "No se pudo extraer texto del PDF. Si es un escaneo, adjunta la página que te interesa como imagen o añade una transcripción.",
      unsupported: "El asistente no puede leer este formato. Adjunta una imagen, un PDF con texto que se pueda buscar, un informe de texto o un documento de oficina compatible.",
      imageOffset: "Las imágenes se leen completas. Usa el parámetro focus para examinar una zona concreta.",
      budget: "Se agotó el presupuesto diario de IA del asistente.",
    },
    /** Notices in the conversation when a reply was stopped or failed. */
    stopped: "Se detuvo la respuesta.",
    replyFailed: "El asistente no pudo responder. Inténtalo de nuevo. Si el problema persiste, consulta los registros del Worker.",
  },

  /** Research batch validation (worker/research.js validateBatch); `at` is where in the batch, e.g. findings[0]. */
  batch: {
    notObject: "batch debe ser un objeto JSON",
    objectsRequired: (key: string) => `${key} debe ser una lista de objetos`,
    peopleArray: (key: string) => `${key}.people debe ser una lista de identificadores de personas`,
    missingPerson: (at: string) => `${at}: falta la persona (person)`,
    personNotInTree: (at: string, id: unknown) => `${at}: la persona ${JSON.stringify(id)} no figura en este árbol`,
    noSources: (at: string) => `${at}: faltan fuentes (sources). Cada afirmación debe llevar una cita`,
    sourceTitle: (at: string, j: number) => `${at}.sources[${j}]: falta el título (title)`,
    sourceWhere: (at: string, j: number) => `${at}.sources[${j}]: indica el enlace (url) o añade una nota (note) que explique dónde encontrar el registro`,
    findingKind: (at: string, allowed: readonly string[]) => `${at}: ${oneOf("kind", allowed)}`,
    confidence: (at: string) => `${at}: confidence debe ser high, medium o low`,
    emptyFinding: (at: string) => `${at}: el campo finding está vacío`,
    factId: (at: string) => `${at}: fact debe ser un identificador de hecho, como e3 (un evento) o n1 (un nombre)`,
    proposedOps: (at: string) => `${at}: proposed_ops debe ser una lista de operaciones de edición`,
    proposedDelete: (at: string) => `${at}: las operaciones de proposed_ops no pueden eliminar personas`,
    resolutionSet: (at: string) => `${at}: los editores completan el campo resolution. Omítelo en los resultados de la investigación`,
    peopleStatus: (at: string, allowed: readonly string[]) => `${at}: ${oneOf("status", allowed)}`,
    missingTitle: (at: string) => `${at}: falta el título (title)`,
    missingSlug: (at: string) => `${at}: falta el identificador de la historia (slug)`,
    emptyBody: (at: string) => `${at}: falta el texto de la historia (body)`,
    keepCitations: (at: string) => `${at}: faltan fuentes (sources). Conserva las citas de la historia`,
    todoPriority: (at: string) => `${at}: priority debe ser high, medium o low`,
    missingTask: (at: string) => `${at}: falta el texto de la tarea (task)`,
    todoDoneId: (at: string) => `${at}: indica el identificador de la tarea (id) o su texto (task)`,
    logResult: (at: string) => `${at}: result debe ser found, nil o inconclusive`,
    logSearched: (at: string) => `${at}: indica en searched dónde buscaste (colección, sitio o archivo)`,
    noMedia: "media: por ahora solo el propietario puede adjuntar fotos. Los lotes de investigación aún no lo permiten",
  },

  /** Editing stories directly (worker/stories.js). */
  stories: {
    editorsOnly: "Solo los editores pueden escribir o modificar historias directamente. Envía la historia como sugerencia.",
    noSuch: (slug: string) => `En este árbol no hay ninguna historia «${slug}» que puedas editar.`,
    changed: "La historia cambió desde que la abriste. Vuelve a cargar la página e inténtalo de nuevo.",
    bodyRequired: "Añade el texto de la historia.",
    invalid: "La historia no pasó la validación.",
  },

  /** The MCP server (worker/mcp.js): JSON-RPC errors and tool errors an AI client shows its user. */
  mcp: {
    tooLargeToEmbed: "El archivo supera los 8 MB y no se incluyó en la respuesta. El miembro puede iniciar sesión en el sitio y abrirlo desde download_url.",
    imageTooLarge: "La imagen es demasiado grande para el cliente de IA y no se pudo reducir aquí. El miembro puede iniciar sesión en el sitio y abrirla desde download_url.",
    imageScaled: (original: { width: number; height: number } | null | undefined) =>
      `Se redujo la imagen para ajustarla a los límites del cliente de IA${original ? ` (original de ${original.width}×${original.height} px)` : ""}. Tras iniciar sesión en el sitio, el miembro puede abrir la imagen original desde download_url.`,
    cards: {
      title: "Registros del árbol familiar",
      open: "Abrir en el árbol familiar",
      loading: "Cargando registros…",
      empty: "Este resultado no contiene registros vinculados.",
      failed: "No se pudieron cargar los registros.",
      cancelled: "Solicitud cancelada.",
      unavailable: "No se pudieron cargar las tarjetas en esta aplicación. La respuesta incluye los registros con enlaces al sitio.",
      suggestion: (id: number) => `Sugerencia n.º ${id}`,
      run: (id: string) => `Ejecución del agente ${id}`,
      todo: (id: number) => `Tarea n.º ${id}`,
      report: "Informe",
      attachment: "Archivo adjunto",
      photo: "Foto o escaneo",
    },
    resourceNotFound: "No se encontró el recurso MCP.",
    requestTooLarge: "La solicitud MCP es demasiado grande.",
    parseError: "Error de análisis. El cuerpo debe contener un mensaje JSON-RPC 2.0.",
    invalidRequest: "Solicitud no válida. Se esperaba una solicitud JSON-RPC 2.0.",
    unknownMethod: (m: string) => `Método no encontrado: ${m}`,
    unknownTool: (t: string) => `Herramienta desconocida: ${t}`,
    toolNotAllowed: (t: string) => `Para usar ${t} necesitas un rol que no tienes en ningún árbol.`,
    badArguments: (detail: string) => `Argumentos no válidos: ${detail}`,
    missing: (field: string) => `El campo ${field} es obligatorio.`,
    notInTree: (id: string) => `El registro ${id} no existe en este árbol o no está visible en tu vista.`,
    noStory: (slug: string) => `La historia «${slug}» no figura en tu vista del árbol.`,
    badOrigin: "Este origen no tiene permiso para llamar al servidor MCP.",
    postOnly: "El servidor MCP recibe solicitudes JSON-RPC por POST (Streamable HTTP sin flujo SSE).",
    mediaTooLarge: (mb: number) => `El archivo supera los ${mb} MB y es demasiado grande para enviarlo por MCP. Ábrelo en el sitio.`,
    badBase64: "El campo data_base64 no contiene datos en base64 válidos.",
    oneSource: "Envía el archivo mediante url o data_base64, pero no ambos.",
    badUrl: "En url indica un enlace https público al archivo, alojado en otro sitio y sin necesidad de iniciar sesión.",
    urlFailed: (status: number) => `No se pudo descargar el archivo desde url (HTTP ${status}). Si requiere iniciar sesión, descárgalo en tu espacio de trabajo y usa get_upload_link.`,
    urlUnreachable: "No se pudo descargar el archivo desde url. Si requiere iniciar sesión, descárgalo en tu espacio de trabajo y usa get_upload_link.",
    transcriptReason: "Transcripción literal del archivo",
    transcriptAfterReview: "La transcripción aún no se ha guardado porque el archivo adjunto está pendiente de revisión. Cuando se apruebe, añádela con set_transcript.",
    failed: (status: number, msg: string) => `${msg} (HTTP ${status})`,
  },

  /** Encryption key setup for research site credentials (worker/secrets.js). */
  secrets: {
    keyHelp,
    keyMissing: `No se pueden guardar las credenciales porque falta SITE_CREDENTIALS_KEY. ${keyHelp}`,
    keyInvalid: `SITE_CREDENTIALS_KEY debe contener 32 bytes codificados en base64. ${keyHelp}`,
  },
} as const;
