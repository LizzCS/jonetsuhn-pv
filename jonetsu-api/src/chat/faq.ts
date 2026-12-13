// Preguntas frecuentes que el chatbot usa para responder.
// Son las mismas que se muestran en la página "Sobre nosotros"
// (jonetsu-web/lib/contenido.ts): si cambias una, cámbiala en los dos lados.

export const PREGUNTAS_FRECUENTES = [
  {
    pregunta: '¿Dónde están ubicados?',
    respuesta:
      'Trabajamos con pop-ups, así que no tenemos un local fijo: el lugar cambia en cada servicio, según el espacio que nos abre sus puertas. Cuando se confirma tu pago, te mostramos el lugar y la hora exactos de tu servicio.',
  },
  {
    pregunta: '¿Son de San Pedro Sula?',
    respuesta: 'Sí. Por ahora todos nuestros pop-ups son en San Pedro Sula.',
  },
  {
    pregunta: '¿Cómo hago una reserva?',
    respuesta:
      'Entra a «Servicios», elige un pop-up y un horario con platos disponibles, arma tu pedido y paga. Los cupos por plato son limitados, así que te recomendamos reservar apenas se anuncie el servicio.',
  },
  {
    pregunta: '¿Cómo puedo pagar?',
    respuesta:
      'Por transferencia bancaria. Al hacer tu pedido ves los datos de la cuenta y subes la foto del comprobante en la misma página. Tienes 20 minutos para hacerlo; si no, los platos se liberan para otras personas. Cuando verificamos el pago, te llega por correo tu código de acceso.',
  },
  {
    pregunta: '¿Hay algún código de vestimenta?',
    respuesta:
      'No. Ven a disfrutar de nuestros platos como quieras y como te sientas cómodo.',
  },
  {
    pregunta: '¿Aceptan mascotas?',
    respuesta:
      'No. Queremos que la comida sea el centro de la experiencia y, como cambiamos de lugar seguido, cada local tiene sus propias reglas. Por eso preferimos no recibir mascotas.',
  },
  {
    pregunta: '¿Puedo pedir para llevar?',
    respuesta:
      'Te recomendamos comer en el lugar: así pensamos cada plato. En el camino la calidad puede cambiar, y no podemos responder por el estado de los platos una vez salen de cocina. Si aun así lo necesitas para llevar, escríbenos por Instagram antes de pagar; el empaque tiene un costo adicional.',
  },
];

export const FAQ_TEXTO = PREGUNTAS_FRECUENTES.map(
  ({ pregunta, respuesta }) => `- ${pregunta} ${respuesta}`,
).join('\n');
