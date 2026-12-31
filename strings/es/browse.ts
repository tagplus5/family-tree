// User-facing text: browse. See strings/index.ts for the conventions.
// Paragraphs with code spans are arrays: even items are plain text, odd items are code.
import { count } from "../format.ts";

export const browse = {
  datesUnknown: "fechas desconocidas",
  filters: { allBranches: "Todas las ramas", directOnly: "Solo antepasados directos" },
  notFound: { title: "Página no encontrada", home: "Ir al inicio" },

  search: {
    title: "Buscar",
    label: "Buscar en todos los registros",
    placeholder: "Nombre, lugar, palabra o \"frase\"",
    hint: "Busca en nombres y apellidos, incluidas las variantes de escritura y los nombres que suenan parecido, así como en hechos, lugares, notas, citas, transcripciones, historias, hallazgos, tareas y fuentes. Todas las palabras deben aparecer en un mismo registro. Para buscar una frase exacta, escríbela entre comillas.",
    variants: "Incluir nombres y apellidos que suenen o se escriban de forma parecida",
    count: (n: number) => count("es", n, "registro", "registros"),
    none: "Ningún registro contiene todas esas palabras.",
    more: (n: number) => `Mostrar ${n} más`,
    all: "Todo",
    kinds: { person: "Personas", story: "Historias", finding: "Hallazgos", todo: "Tareas", source: "Fuentes" },
    kind: { person: "Persona", story: "Historia", finding: "Hallazgo", todo: "Tarea", source: "Fuente" },
    fields: { name: "nombre", fact: "hecho", note: "nota", citation: "cita", status: "estado de la investigación", title: "título", text: "texto", where: "dónde buscar", outcome: "resultado", transcript: "transcripción" },
    how: { sounds: (w: string) => `suena como ${w}`, close: (w: string) => `se escribe de forma parecida a ${w}` },
    about: "sobre",
    meaning: {
      title: "Registros relacionados por su contenido",
      hint: "AI Search encuentra registros sobre el mismo tema aunque usen otras palabras. También busca en el texto de los documentos e informes adjuntos.",
      loading: "Buscando registros relacionados…",
      none: "No se han encontrado registros estrechamente relacionados.",
      kind: { person: "Persona", story: "Historia", finding: "Hallazgo", source: "Fuente", document: "Documento" },
    },
  },

  home: {
    stats: { people: "Personas", directAncestors: "Antepasados directos", generations: "Generaciones", earliestBirth: "Primer nacimiento", citations: "Citas" },
    explore: "Explorar el árbol",
    startWith: (name: string) => `Empezar por ${name}`,
    researchStatus: "Estado de la investigación",
    fanCaption: (name: string) => `Cinco generaciones de antepasados de ${name}. En gris aparecen quienes aún no se han identificado.`,
    lines: { four: "Cuatro abuelos, cuatro ramas", other: "Ramas de la familia", allPeople: "Todas las personas →" },
    branchCard: {
      line: (label: string) => `Rama ${label}`,
      born: (place: string) => ` · nació en ${place}`,
      people: (n: number) => `${count("es", n, "persona", "personas")} en esta rama →`,
    },
    stories: { title: "Historias", all: "Todas las historias →" },
    solid: {
      title: "¿Hasta qué punto es fiable este árbol?",
      text: "Para cada persona indicamos si hay documentos independientes que confirmen su identidad. Los datos de otros árboles de Ancestry por sí solos no bastan.",
      problems: (n: number) => `${count("es", n, "problema detectado", "problemas detectados")} en la comprobación automática de datos →`,
    },
    questions: { title: "Principales preguntas sin resolver", all: "Todas las tareas de investigación →", empty: "Aún no hay tareas de investigación." },
  },

  branch: {
    line: (label: string) => `Rama ${label}`,
    heading: (label: string) => `La rama ${label}`,
    ancestorsOf: (name: string) => `Antepasados de ${name}`,
    allPeople: (n: number) => `Todas las personas (${n.toLocaleString("es")})`,
    surnames: "Apellidos: ",
    stories: "Historias",
    direct: "Antepasados directos",
    others: "Otros familiares",
  },

  people: {
    title: "Personas",
    filter: "Nombre, apellido o lugar…",
    branch: "Filtrar por rama familiar",
    status: "Filtrar por estado de verificación",
    anyStatus: "Cualquier estado",
    count: (n: number) => count("es", n, "persona", "personas"),
    noSurname: "Sin apellido",
    none: "No hay personas que coincidan.",
  },

  timeline: {
    title: "Cronología",
    scope: "Personas en la cronología",
    direct: "Antepasados directos",
    everyone: "Todos",
    hint: "Las filas sombreadas muestran el contexto histórico.",
    married: " se casó con ",
    decade: (d: number) => `Década de ${d}`,
  },

  map: {
    loading: "Cargando el mapa…",
    failed: "No se ha podido cargar la biblioteca de mapas. Comprueba tu conexión a internet.",
    leafletFailed: "No se ha podido cargar Leaflet",
  },

  tree: {
    title: (name: string) => `Árbol · ${name}`,
    unknownFather: "Padre desconocido",
    unknownMother: "Madre desconocida",
    type: "Tipo de árbol",
    ancestors: "Antepasados",
    descendants: "Descendientes",
    generations: "Generaciones",
    profile: "Perfil →",
    panel: {
      close: "Cerrar el perfil",
      centre: "Centrar el árbol aquí",
      fullProfile: "Perfil completo",
      stories: "Historias",
    },
    zoomIn: "Acercar",
    zoomOut: "Alejar",
    fit: "Ajustar el árbol a la pantalla",
    hintMouse: "Haz clic en una persona para ver su perfil · arrastra para mover el árbol · usa la rueda para cambiar el zoom",
    hintTouch: "Toca a una persona para ver su perfil · arrastra para mover el árbol · junta o separa dos dedos para cambiar el zoom",
    view: "Vista",
    views: { chart: "Diagrama", family: "Familia", fan: "Abanico", outline: "Lista" },
    viewHelp: {
      chart: "Recuadros unidos por líneas, con una generación por columna",
      family: "Padres arriba, hijos abajo, hermanos y cónyuges a los lados",
      fan: "Anillos de antepasados o descendientes",
      outline: "Una lista numerada fácil de leer en el móvil",
    },
    generation: (g: number) => (g === 1 ? "Padres" : g === 2 ? "Abuelos" : g === 3 ? "Bisabuelos" : g === 4 ? "Tatarabuelos" : `Antepasados de la ${g}.ª generación`),
    descGeneration: (g: number) => (g === 1 ? "Hijos" : g === 2 ? "Nietos" : g === 3 ? "Bisnietos" : g === 4 ? "Tataranietos" : `Descendientes de la ${g}.ª generación`),
    found: (n: number, of: number) => `${n} de ${of} ${n === 1 ? "identificado" : "identificados"}`,
    ahnentafel: "En el sistema Ahnentafel, el número del padre es el doble del número de su hijo o hija. El de la madre es el del padre más uno.",
    daboville: "En el sistema d’Aboville, 1.2 corresponde al segundo hijo de la persona con el número 1.",
    noParents: "No hay datos sobre los padres.",
    noChildren: "No hay datos sobre los hijos.",
    spouse: (name: string) => `⚭ ${name}`,
  },

  fan: {
    unknown: "Persona sin identificar. Puedes continuar la investigación aquí.",
    label: (name: string) => `Diagrama en abanico de los antepasados de ${name}`,
  },

  stories: {
    title: "Historias",
    intro: "Estas historias se basan en documentos. Cada una incluye sus fuentes y señala los datos dudosos.",
    family: "Familia",
    empty: { none: "Aún no hay historias.", aiAdd: " Crea un borrador arriba o añade", add: " Añade", rest: [" las historias a ", "research.json", " → ", "stories", "."] },
    draft: {
      summary: "Crear un borrador con IA",
      hint: "· la IA redactará una historia con los datos del árbol y la enviará a Sugerencias para su revisión",
      needPerson: "Añade al menos una persona.",
      person: "Añadir una persona…",
      add: "Añadir",
      who: "¿De quién trata la historia? Añade a una o varias personas. Solo puedes elegir a personas fallecidas.",
      remove: "Quitar",
      instructions: "Enfoque, por ejemplo «su viaje a Inglaterra después de la guerra» (opcional)",
      length: "Extensión",
      lengths: { short: "Breve (unas 300 palabras)", medium: "Media (unas 700 palabras)", long: "Larga (unas 1200 palabras)" },
      submit: "Crear borrador",
    },
  },

  story: {
    people: "Personas: ",
    sources: "Fuentes",
    back: "← Todas las historias",
    review: {
      summary: "Revisar con IA",
      hint: "· la IA contrastará cada afirmación con los documentos y propondrá una nueva versión",
      instructions: "¿Qué quieres cambiar? Por ejemplo, «acorta el texto» o «cuenta más sobre la mudanza» (opcional)",
      start: "Iniciar la revisión",
    },
  },

  about: {
    title: "Cómo funciona este sitio",
    intro: ["La aplicación (", "web/", ") no contiene datos familiares. Un Worker de Cloudflare sirve el árbol desde una base de datos D1 privada solo a quienes tienen acceso a través de Cloudflare Access. Los datos se preparan a partir de dos archivos privados."],
    gedcom: {
      title: "1. El archivo GEDCOM",
      text: [" (", "*.ged", ") contiene la estructura del árbol, las personas, las familias, los acontecimientos y las citas de Ancestry. Sigue editando el árbol en Ancestry o Gramps. Después, exporta un nuevo GEDCOM y sustituye el archivo anterior."],
    },
    research: {
      title: "2. El archivo de investigación",
      text: [" (", "research.json", ") reúne los datos difíciles de guardar en Ancestry, como el estado de verificación de cada persona, los hallazgos con enlaces a las fuentes, las correcciones, las historias, el contexto histórico y la lista de tareas. Cada dato se vincula al identificador de la persona en el GEDCOM, por lo que se conserva al volver a exportar el árbol."],
    },
    build: {
      text: ["Ejecuta ", "python3 tools/build.py", " para generar el archivo ", "build/seed.sql", " y cárgalo en la base de datos D1 de Cloudflare siguiendo las instrucciones del README. El proceso también detecta duplicados, edades imposibles, personas con dos pares de progenitores, acontecimientos mal clasificados y fechas incorrectas. Consulta los resultados en "],
      link: "Investigación → Problemas en los datos",
      end: ".",
    },
    levels: {
      title: "Niveles de verificación",
      verified: " — hay documentos independientes que confirman la identidad y las fechas clave. ",
      "partly-verified": " — se han confirmado algunos hechos. ",
      unverified: " — solo hay datos del árbol de Ancestry. ",
      disputed: " — las pruebas contradicen lo que indica el árbol.",
    },
    photos: {
      title: "Fotos",
      text: (n: number) => [`La exportación de Ancestry incluye ${count("es", n, "referencia", "referencias")} a fotos y documentos, pero no los archivos. Descárgalos, súbelos al contenedor de R2 (o a `, "family-data/media/", " para la vista previa local) y añádelos a la sección ", "media", " de ", "research.json", ", por ejemplo ", '{"I123": [{"file": "photos/name.jpg", "portrait": true}]}', "."],
    },
  },
} as const;
