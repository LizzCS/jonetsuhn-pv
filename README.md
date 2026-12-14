# Jonetsuhn Japanese Kitchen

### Proyecto de Vinculación – Grupo 2

---

## Integrantes

| Nombre             |
| ------------------ |
| Fernando Hernandez |
| Cristina Sabillón  |
| Ayleen Cruz        |

---

## Descripción del Proyecto

El proyecto de vinculación **Jonetsuhn Japanese Kitchen** consiste en el desarrollo de un sitio web para la gestión de reservaciones de cupo y pedidos de un restaurante japonés.

La plataforma permitirá a los clientes consultar los horarios disponibles, visualizar los platos y sus cantidades disponibles para cada horario, realizar pedidos e ingresar sus datos para completar una reserva. Al finalizar el proceso, se generará una factura correspondiente al pedido.

El sistema también contará con un panel administrativo que permitirá gestionar el inventario de productos, los horarios disponibles, la cantidad de platos asignados a cada cupo y el historial de reservas. Además, se incluirá un módulo de reportes para facilitar el análisis de las ventas y la actividad del restaurante.

---

## Objetivos

- Desarrollar una plataforma web para realizar reservaciones y pedidos de manera sencilla.
- Permitir a los clientes consultar la disponibilidad de horarios y platos.
- Facilitar la administración del inventario y los cupos del restaurante.
- Generar facturas y conservar el historial de reservas.
- Proporcionar reportes que ayuden a analizar las ventas y la demanda del restaurante.

---

## Funcionalidades

### Sección de Cliente

- **Página de Inicio:** Presentación del restaurante y acceso a las principales secciones del sitio.
- **Página de Menú:** Visualización de los platos y productos disponibles.
- **Página de Pedidos:** Consulta de horarios disponibles, selección de cupos y platos, e ingreso de los datos del cliente para finalizar la reserva.
- **Página de Historial:** Consulta de reservas y facturas anteriores para clientes registrados.
- **Página About Me:** Información acerca del restaurante.
- **Chatbot:** Respuestas a preguntas frecuentes. Las consultas específicas podrán ser transferidas al personal del restaurante.
- **Factura:** Generación de una factura al completar el pedido.
- **Pago:** Acceso mediante un enlace de pago. El proveedor de pago está pendiente de selección.

Los clientes podrán realizar reservas como invitados (*guest*), proporcionando la información requerida. El historial de reservas estará disponible para los usuarios que hayan realizado pedidos mediante una cuenta.

### Sección de Administrador

- **Gestión de Productos:** Agregar, editar y eliminar platos o productos del inventario.
- **Gestión de Inventario:** Administrar las cantidades disponibles de los productos.
- **Gestión de Horarios y Cupos:** Ingresar manualmente los horarios disponibles y establecer la cantidad máxima de platos que podrán ordenarse en cada horario.
- **Gestión de Reservas:** Visualizar las reservas realizadas por los clientes.
- **Página de Reportes:** Consultar resúmenes de ventas según un rango de fechas seleccionado.
- **Historial Administrativo:** Revisar las reservas y los servicios realizados para apoyar la contabilidad y el análisis del restaurante.

Los reportes podrán incluir información como los platos más vendidos, los horarios más populares y la cantidad de platos vendidos durante un período determinado.

---

## Páginas del Sistema

### Frontend

| Página | Descripción |
|---|---|
| Inicio | Página principal del restaurante. |
| Menú | Presentación de los platos disponibles. |
| Admin | Panel de administración del restaurante. |
| Pedidos | Selección de horarios, cupos y platos para realizar una reserva. |
| Historial | Consulta de reservas y facturas anteriores. |
| About Me | Información del restaurante. |
| Reportes | Resumen de ventas y actividad del restaurante. |

### Backend

El backend será responsable de implementar la lógica y los servicios relacionados con:

- Manejo de facturas.
- Manejo de cupos y horarios disponibles.
- Manejo de productos e inventario.
- Manejo de pagos.
- Gestión de reservas y clientes.
- Validaciones y reglas de negocio.
- Generación de reportes.

---

## Reglas de Negocio

1. El cliente únicamente podrá reservar en horarios que estén disponibles.
2. Cada horario tendrá un límite máximo de platos disponibles. Por ejemplo, el horario de 7:00 p. m. a 8:00 p. m. podrá tener un máximo de 15 platos.
3. La disponibilidad de un horario dependerá de la cantidad de platos restantes, no únicamente de la cantidad de reservas realizadas.
4. Un horario continuará disponible mientras todavía existan platos disponibles. Por ejemplo, si se asignaron 15 platos y se ordenaron 13, todavía podrán ordenarse 2 platos en ese horario.
5. Los clientes podrán realizar reservas como invitados ingresando sus datos personales requeridos.
6. El cliente tendrá un período de gracia de **5 minutos** para completar la reserva de los cupos seleccionados.
7. El cliente podrá reservar varios cupos, sujeto a la disponibilidad existente.
8. Cuando la cantidad de platos disponibles para un horario llegue a cero, dicho horario dejará de estar disponible para nuevas reservas.
9. Si un cliente cancela una reserva, se deberá contemplar la posibilidad de reagendarla para otro horario disponible, según las reglas de cancelación del restaurante.
10. Al finalizar una reserva, se generará la factura correspondiente.
11. El sistema conservará el historial de reservas y facturas de los clientes que cuenten con acceso a dicha funcionalidad.
12. El administrador será responsable de ingresar los productos, sus cantidades y los horarios disponibles.
13. Los pagos se realizarán mediante un enlace de pago. La integración específica queda pendiente de selección.

---

## Tecnologías

Las tecnologías utilizadas en el desarrollo del proyecto incluyen:

### Frontend
- Next.js
- TypeScript
- Material UI (MUI)

### Backend
- NestJS
- TypeScript
- Prisma 

### Base de Datos
- PostgreSQL
