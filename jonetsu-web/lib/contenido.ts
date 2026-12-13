// Textos de las páginas Inicio y Sobre nosotros, tomados del material del
// negocio (corregidos). Cámbialos aquí, no en las páginas.
//
// Las preguntas frecuentes también las usa el chatbot: si cambias una aquí,
// cámbiala igual en jonetsu-api/src/chat/faq.ts.

export const INSTAGRAM = {
  usuario: "@jonetsuhn",
  url: "https://www.instagram.com/jonetsuhn/",
};

// Abre el chat de WhatsApp con un mensaje inicial ya escrito
export const WHATSAPP = {
  numero: "+504 9468-0759",
  url: `https://wa.me/50494680759?text=${encodeURIComponent("¡Hola, Jonetsu! Quiero información.")}`,
};

export const INICIO = {
  lema: "Cocina japonesa auténtica, en pop-ups por San Pedro Sula.",
  bienvenida:
    "Jonetsu (情熱) significa pasión. Llevamos la cocina japonesa tradicional a pop-ups en San Pedro Sula: cada servicio tiene su fecha, su horario y un cupo limitado de platos, preparados con técnicas aprendidas en Japón.",
  popups:
    "Un pop-up es un restaurante temporal: abre por tiempo limitado (una noche, un fin de semana o varias semanas) en un espacio distinto cada vez. Anunciamos cada uno con su fecha y los platos que vamos a servir.",
  catering:
    "Te llevamos la gastronomía japonesa auténtica a tus eventos privados, corporativos u ocasiones especiales. Escríbenos y armamos juntos el menú.",
  pasos: [
    {
      titulo: "Elige un servicio",
      texto: "Revisa los pop-ups abiertos y escoge el horario que te quede mejor.",
    },
    {
      titulo: "Arma tu pedido",
      texto: "Elige tus platos y bebidas. Cada plato tiene un cupo limitado.",
    },
    {
      titulo: "Paga y recibe tu código",
      texto:
        "Sube la foto de tu transferencia. Cuando la verificamos, te enviamos tu código de acceso por correo.",
    },
  ],
};

// Para la banda en movimiento
export const PLATOS = [
  { jp: "ラーメン", es: "Ramen" },
  { jp: "餃子", es: "Gyōza" },
  { jp: "おにぎり", es: "Onigiri" },
  { jp: "カツ丼", es: "Katsudon" },
  { jp: "情熱", es: "Pasión" },
];

export const NOSOTROS = {
  porQue: [
    "Jonetsu (情熱, jōnetsu) es una palabra japonesa que significa pasión, entusiasmo o fervor. Es lo que sentimos por la cocina japonesa y lo que queremos expresar en cada plato.",
    "Somos un equipo apasionado por la gastronomía y la cultura de Japón. Buscamos reflejar en todo lo que hacemos (cada plato, cada servicio, cada detalle) lo que aprendimos allá.",
  ],
  mision:
    "Ofrecer una experiencia gastronómica japonesa auténtica, con técnica, cuidado en cada detalle y productos de calidad, que refleje la pasión que sentimos por esta cocina.",
  vision:
    "Ser el estándar de calidad de la gastronomía japonesa auténtica y tradicional en Honduras: traer Japón en cada experiencia, en cada plato y en nuestra forma de servir, con el nivel de exigencia que aprendimos allá.",
};

export const HISTORIA = [
  {
    titulo: "Nuestro chef",
    texto:
      "Mauricio Hernández es un apasionado de la gastronomía japonesa. Tanto, que decidió ir a estudiar a Japón: para él era la única manera de aprender de forma auténtica los platos tradicionales y las historias detrás de ellos.",
  },
  {
    titulo: "Un sueño",
    texto:
      "Jonetsu nació como el sueño de un joven que quería ofrecer ese sabor auténtico, con platos que van más allá de lo que en Honduras se conoce como comida japonesa.",
  },
  {
    titulo: "Más que ramen y gyōza",
    texto:
      "La cocina japonesa tiene platos para todos los gustos, y detalles que solo se aprenden y se aprecian estando allá.",
  },
  {
    titulo: "Japón en Honduras",
    texto:
      "Lo que buscamos es traer Japón a Honduras a través de su gastronomía auténtica, tal y como debe ser.",
  },
];

// Adaptadas a cómo funciona la página (pedido en línea y pago por transferencia)
export const PREGUNTAS_FRECUENTES = [
  {
    pregunta: "¿Dónde están ubicados?",
    respuesta:
      "Trabajamos con pop-ups, así que no tenemos un local fijo: el lugar cambia en cada servicio, según el espacio que nos abre sus puertas. Cuando se confirma tu pago, te mostramos el lugar y la hora exactos de tu servicio.",
  },
  {
    pregunta: "¿Son de San Pedro Sula?",
    respuesta: "Sí. Por ahora todos nuestros pop-ups son en San Pedro Sula.",
  },
  {
    pregunta: "¿Cómo hago una reserva?",
    respuesta:
      "Entra a «Servicios», elige un pop-up y un horario con platos disponibles, arma tu pedido y paga. Los cupos por plato son limitados, así que te recomendamos reservar apenas se anuncie el servicio.",
  },
  {
    pregunta: "¿Cómo puedo pagar?",
    respuesta:
      "Por transferencia bancaria. Al hacer tu pedido ves los datos de la cuenta y subes la foto del comprobante en la misma página. Tienes 20 minutos para hacerlo; si no, los platos se liberan para otras personas. Cuando verificamos el pago, te llega por correo tu código de acceso.",
  },
  {
    pregunta: "¿Hay algún código de vestimenta?",
    respuesta:
      "No. Ven a disfrutar de nuestros platos como quieras y como te sientas cómodo.",
  },
  {
    pregunta: "¿Aceptan mascotas?",
    respuesta:
      "No. Queremos que la comida sea el centro de la experiencia y, como cambiamos de lugar seguido, cada local tiene sus propias reglas. Por eso preferimos no recibir mascotas.",
  },
  {
    pregunta: "¿Puedo pedir para llevar?",
    respuesta:
      "Te recomendamos comer en el lugar: así pensamos cada plato. En el camino la calidad puede cambiar, y no podemos responder por el estado de los platos una vez salen de cocina. Si aun así lo necesitas para llevar, escríbenos por Instagram antes de pagar; el empaque tiene un costo adicional.",
  },
];
