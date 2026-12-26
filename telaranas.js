/* ==========================================================
   EL VIAJE ENTRE TELARAÑAS
 
   La idea en tres frases:
   1. Imagina un túnel. Cada telaraña y cada cuadro de texto está a una
      profundidad distinta, y ese número se llama "z".
   2. La cámara también tiene una z. Al hacer scroll, la cámara avanza.
   3. Lo que está lejos se dibuja pequeño y lo que está cerca, grande.
      Esa cuenta está en la función escalaSegun().
 
   Orden recomendado para leerlo: AJUSTES, escalaSegun, medir,
   camaraSegunScroll, colocarPaneles, fotograma y saltarA.
   ========================================================== */
 
 
/* ---------- AJUSTES: cambia números aquí y recarga la página ---------- */
 
const SEPARACION = 6;            // profundidad entre un cuadro y el siguiente
const TELAS_POR_TRAMO = 3;       // telarañas sueltas entre dos secciones
const VISTA = 8;                 // a partir de esta distancia no se ve nada
const SEGUNDOS_POR_CREDITO = 2.6;
const SEGUNDOS_ENTRAR = 0.7;     // lo que tarda en meterse en una telaraña
const SEGUNDOS_LLEGAR = 1.1;     // y en llegar al apartado
 
// Cuánto scroll dura cada fase (1 = una pantalla de alto)
const SCROLL_LLEGADA = 1.1;
const SCROLL_LECTURA = 0.1;
const SCROLL_SALIDA = 0.5;
 
// Cuando dejas de mover el scroll este tiempo, la cámara termina el viaje sola
const MILISEGUNDOS_DE_PAUSA = 120;
 
// El cuadro desaparece cuando la cámara lo ha pasado esta distancia
const PASADO = 0.75;
 
// El fondo: azul donde da la luz y casi negro en el lado contrario
const COLORES_FONDO = ["#235f92", "#153f68", "#091d39", "#040a18", "#02040b"];
 
// Los hilos: negros a contraluz y grises donde el fondo está oscuro
const HILO_CON_LUZ = "#02050c";
const HILO_EN_SOMBRA = "#71879e";
const HILO_DEL_MENU = "#a9c3dc";  // más claros, para que se vea que se pueden pulsar
 
 
/* ---------- Elementos de la página ---------- */
 
const raiz = document.documentElement;          // la etiqueta <html>
const lienzoFondo = document.getElementById("lienzo-fondo");
const lienzoFrente = document.getElementById("lienzo-frente");
const fondo = lienzoFondo.getContext("2d");     // el "pincel" de cada lienzo
const frente = lienzoFrente.getContext("2d");
const controles = document.querySelector(".controles");
const enlaceVolver = document.getElementById("volver");
const botonModo = document.getElementById("boton-modo");
const botonSaltar = document.getElementById("boton-saltar");
const enlacesMapa = [...document.querySelectorAll(".mapa a")];
 
// Un objeto por cada sección, con su cuadro y su profundidad
const escenas = [...document.querySelectorAll(".escena")].map((seccion, i) => ({
  seccion,
  panel: seccion.querySelector(".panel"),
  z: i * SEPARACION,
  luzDerecha: i % 2 === 0,       // la luz cambia de lado en cada sección
}));
 
// Los créditos van antes del primer cuadro, así que su z es negativa
const listaCreditos = [...document.querySelectorAll(".credito")];
const creditos = listaCreditos.map((elemento, i) => ({
  elemento,
  z: (i - listaCreditos.length) * SEPARACION,
  luzDerecha: i % 2 === 0,
}));
const textos = [...creditos, ...escenas];        // todas las paradas, en orden
const Z_INTRO = -(creditos.length + 1) * SEPARACION;
 
 
/* ---------- Estado: lo que va cambiando ---------- */
 
let ancho = 0, alto = 0;         // tamaño de la ventana
let scrollSuave = 0;             // sigue al scroll real, con un poco de retraso
let camaraIntro = 0;             // de Z_INTRO a 0 mientras dura la intro
let inicioIntro = null;          // momento en que empezó (null = no hay intro)
let salto = null;                // viaje directo a un apartado (null = no hay)
let desvio = [0, 0];             // cuánto se aparta la cámara del centro
let actual = 0;                  // número del apartado donde estás parado
let gesto = false;               // hay un gesto de rueda o de dedo en marcha
let dedoPuesto = false;          // el dedo sigue tocando la pantalla
let soloSaltarIntro = false;     // este gesto era para saltar la intro, no para bajar
let avisoDePausa = 0;            // el temporizador que espera la pausa
let ultimoTiempo = 0;
let fotogramaPedido = false;
 
 
/* ---------- Matemáticas pequeñas ---------- */
 
// Deja un número entre un mínimo y un máximo
const limitar = (n, min, max) => Math.min(max, Math.max(min, n));
 
// Punto intermedio entre a y b. Con t = 0 da a, con t = 1 da b
const mezclar = (a, b, t) => a + (b - a) * t;
 
// PERSPECTIVA: a distancia 0 mide lo normal (1), a distancia 1 mide la mitad,
// a distancia 9 la décima parte. Si es negativa, crece: ya la estamos pasando.
const escalaSegun = (distancia) => 1 / (1 + distancia);
 
// Números "al azar" que salen siempre iguales, para que las telarañas
// no cambien de forma cada vez que recargas
function crearAzar(semilla) {
  return function () {
    semilla = (semilla * 16807) % 2147483647;
    return semilla / 2147483647;
  };
}
 
 
/* ---------- Crear las telarañas ---------- */
 
// Añade al dibujo un hilo recto de (x1, y1) a (x2, y2).
// Es un rectángulo muy fino con un grosor distinto en cada punta (g1 y g2):
// por eso los hilos no parecen líneas perfectas de ordenador.
function hilo(dibujo, [x1, y1], [x2, y2], g1, g2) {
  const largo = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / largo, ny = (x2 - x1) / largo;   // hacia un lado
  dibujo.moveTo(x1 + nx * g1, y1 + ny * g1);
  dibujo.lineTo(x2 + nx * g2, y2 + ny * g2);
  dibujo.lineTo(x2 - nx * g2, y2 - ny * g2);
  dibujo.lineTo(x1 - nx * g1, y1 - ny * g1);
  dibujo.closePath();
}
 
// Devuelve el dibujo de una telaraña irregular con el centro en (0, 0)
// "grosor" multiplica lo gordos que son los hilos
function crearTela(azar, minimoRadios = 15, numVueltas = 13, grosor = 1) {
  const dibujo = new Path2D();
  const numRadios = minimoRadios + Math.floor(azar() * 5);
  const torcer = (cuanto) => (azar() - 0.5) * cuanto;      // un error al azar
 
  // 1. Los NUDOS: el punto donde cada hilo recto se cruza con cada vuelta.
  //    A cada uno se le mueve un poco el ángulo y la distancia al centro.
  const nudos = [];
  for (let i = 0; i < numRadios; i++) {
    const angulo = ((i + torcer(0.7)) / numRadios) * Math.PI * 2;
    const fila = [[0, 0]];
    for (let v = 1; v <= numVueltas; v++) {
      const radio = (0.05 + 2.3 * (v / numVueltas) ** 1.45) * (1 + torcer(0.13));
      const a = angulo + torcer(0.05);
      fila.push([Math.cos(a) * radio, Math.sin(a) * radio]);
    }
    nudos.push(fila);
  }
 
  // 2. Unir los nudos con hilos
  for (let i = 0; i < numRadios; i++) {
    const fila = nudos[i];
    const vecina = nudos[(i + 1) % numRadios];
    const grueso = (0.0035 + azar() * 0.0035) * grosor;
    for (let v = 1; v <= numVueltas; v++) {
      // Hacia fuera: hilos gruesos que sujetan la tela
      hilo(dibujo, fila[v - 1], fila[v], grueso * (0.6 + v * 0.06), grueso * (0.66 + v * 0.06));
 
      // Hacia el vecino: algunos faltan y otros saltan a la vuelta siguiente
      if (azar() < 0.07) continue;
      const destino = azar() < 0.08 && v < numVueltas ? v + 1 : v;
      const [x1, y1] = fila[v], [x2, y2] = vecina[destino];
      const cuelga = 0.96 + torcer(0.05);                  // cede hacia el centro
      const medio = [((x1 + x2) / 2) * cuelga, ((y1 + y2) / 2) * cuelga];
      const g = (0.0016 + azar() * 0.0026) * grosor;
      hilo(dibujo, fila[v], medio, g * 1.5, g);
      hilo(dibujo, medio, vecina[destino], g, g * 1.5);
    }
 
    // El hilo recto sigue un poco más allá, para agarrarse a algo
    const [fx, fy] = fila[numVueltas];
    const estira = 1.08 + azar() * 0.22;
    hilo(dibujo, fila[numVueltas], [fx * estira, fy * estira], grueso, grueso * 0.4);
  }
  return dibujo;
}
 
const azar = crearAzar(2027);
const telas = [];
 
// En el inicio, una telaraña pequeña detrás de cada recuadro del menú
const telasMapa = enlacesMapa.map((enlace) => {
  const tela = { enlace, z: 0.02, x: 0, y: 0, giro: azar() * 6, aplastada: 0.88, dibujo: crearTela(azar, 11, 7, 4.5) };
  telas.push(tela);
  return tela;
});
 
// Una telaraña grande para cada una de las demás paradas, detrás de su texto.
// Su sitio en la pantalla (x, y) se calcula en medir().
for (const texto of textos) {
  if (texto === escenas[0]) continue;
  texto.tela = { z: texto.z + 0.03, x: 0, y: 0, giro: azar() * 6, aplastada: 0.9, dibujo: crearTela(azar) };
  telas.push(texto.tela);
}
 
// Y otras sueltas por el camino, que la cámara va atravesando
const ultimaZ = escenas.at(-1).z + SEPARACION;
for (let tramo = Z_INTRO; tramo < ultimaZ; tramo += SEPARACION) {
  for (let i = 0; i < TELAS_POR_TRAMO; i++) {
    const lado = azar() * Math.PI * 2;
    const lejosDelCentro = 0.4 + azar() * 0.5;
    telas.push({
      // Nunca justo delante de un texto: así no lo tapan al leer
      z: tramo + 1.2 + ((i + azar() * 0.6) / TELAS_POR_TRAMO) * (SEPARACION - 2.4),
      x: Math.cos(lado) * lejosDelCentro,
      y: Math.sin(lado) * lejosDelCentro,
      giro: azar() * Math.PI,
      aplastada: 0.6 + azar() * 0.4,             // parece vista de lado
      dibujo: crearTela(azar),
    });
  }
}
telas.sort((a, b) => b.z - a.z);                 // de la más lejana a la más cercana
 
 
/* ---------- Medir: cuánto ocupa todo ---------- */
 
function medir() {
  ancho = raiz.clientWidth;
  alto = window.innerHeight;
 
  // Las pantallas buenas tienen más píxeles de los que dicen
  const nitidez = Math.min(window.devicePixelRatio || 1, 1.5);
  for (const lienzo of [lienzoFondo, lienzoFrente]) {
    lienzo.width = ancho * nitidez;
    lienzo.height = alto * nitidez;
    lienzo.getContext("2d").setTransform(nitidez, 0, 0, nitidez, 0, 0);
  }
 
  // El centro de cada telaraña (y la luz) a un lado; el texto irá al contrario
  const estrecha = ancho < 700;
  textos.forEach((texto, i) => {
    const desdeElBorde = estrecha ? 0.12 : 0.09;
    texto.luzX = ancho * (texto.luzDerecha ? 1 - desdeElBorde : desdeElBorde);
    texto.luzY = alto * (estrecha ? 0.86 : [0.56, 0.42, 0.66][i % 3]);
    if (!texto.tela) return;
    texto.tela.x = (texto.luzX - ancho / 2) / tamanoTela();
    texto.tela.y = (texto.luzY - alto / 2) / tamanoTela();
  });
 
  const arriba = controles.offsetHeight;
  let posicion = 0;
 
  for (const escena of escenas) {
    if (!enViaje()) {
      escena.seccion.style.height = "";
      escena.panel.style.cssText = "";
      continue;
    }
    escena.ancho = escena.panel.offsetWidth;
    escena.alto = escena.panel.offsetHeight;
    const hueco = ancho - escena.ancho;
    escena.x = estrecha ? hueco / 2 : hueco * (escena.luzDerecha ? 0.22 : 0.78);
 
    // Si cabe, se centra. Si es más alto que la pantalla, empieza arriba
    // y "sobra" dice cuánto hay que subirlo para leerlo entero.
    const margen = 36;
    const libre = alto - arriba - margen * 2;
    escena.arriba = arriba + margen + Math.max(0, (libre - escena.alto) / 2);
    escena.sobra = Math.max(0, escena.alto - libre);
 
    // Puntos del scroll donde cambia de fase
    const llegada = escena === escenas[0] ? 0 : SCROLL_LLEGADA * alto;
    escena.empieza = posicion;
    escena.lectura = posicion + llegada;
    escena.salida = escena.lectura + escena.sobra + SCROLL_LECTURA * alto;
    escena.termina = escena.salida + SCROLL_SALIDA * alto;
    posicion = escena.termina;
 
    if (escena === escenas[0]) medirMapa(escena);
 
    // La última no se va: la página termina ahí
    const esUltima = escena === escenas.at(-1);
    const final = esUltima ? escena.salida + alto : escena.termina;
    escena.seccion.style.height = final - escena.empieza + "px";
  }
  pedirFotograma();
}
 
 
// Apunta en qué punto del cuadro de inicio está cada recuadro del menú
function medirMapa(inicio) {
  inicio.panel.style.transform = "";             // sin perspectiva, para medir bien
  const esquina = inicio.panel.getBoundingClientRect();
  const nombre = inicio.panel.querySelector(".presentacion").getBoundingClientRect();
  const maximo = limitar(ancho * 0.19, 150, 290);
  const suelo = Math.max(alto, inicio.arriba + inicio.alto + 36);
  for (const tela of telasMapa) {
    const caja = tela.enlace.getBoundingClientRect();
    tela.dentroX = caja.left + caja.width / 2 - esquina.left;
    tela.dentroY = caja.top + caja.height / 2 - esquina.top;
 
    // Cuánto sitio hay hasta el borde más cercano: así ninguna sale cortada
    const x = inicio.x + tela.dentroX, y = inicio.arriba + tela.dentroY;
    let sitio = Math.min(x, ancho - x, y, suelo - y) - 8;
    // Y si está debajo del nombre, que tampoco lo pise
    const debajo = caja.left < nombre.right && caja.top > nombre.bottom;
    if (debajo) sitio = Math.min(sitio, y - (inicio.arriba + nombre.bottom - esquina.top) - 8);
    // 3.25 es lo que mide, como mucho, el hilo más largo de crearTela()
    tela.reducir = limitar(sitio, 70, maximo) / (3.25 * tamanoTela());
  }
}
 
 
/* ---------- La cámara ---------- */
 
// Convierte píxeles de scroll en profundidad de la cámara
function camaraSegunScroll(s) {
  for (const e of escenas) {
    if (s < e.lectura) {                         // llegando al cuadro
      const t = (s - e.empieza) / (e.lectura - e.empieza);
      const frenando = 1 - (1 - t) ** 2;
      return mezclar(e.z - SEPARACION + PASADO, e.z, frenando);
    }
    if (s < e.salida) return e.z;                // parada para leer
    if (s < e.termina && e !== escenas.at(-1)) { // atravesándolo
      const t = (s - e.salida) / (e.termina - e.salida);
      return e.z + PASADO * t * t;
    }
  }
  return escenas.at(-1).z;
}
 
// Durante la intro la cámara avanza sola: corre, frena en cada crédito y sigue
function camaraSegunTiempo(segundos) {
  const paradas = creditos.length + 1;
  const total = segundos / SEGUNDOS_POR_CREDITO;
  if (total >= paradas) return 0;
  const parada = Math.floor(total);
  const t = total - parada;
  const suave = t < 0.5 ? 8 * t ** 4 : 1 - 8 * (1 - t) ** 4;
  return Z_INTRO + (parada + suave) * SEPARACION;
}
 
 
/* ---------- Colocar los textos ---------- */
 
// Agranda o encoge un elemento tomando como centro el de la pantalla
function colocar(elemento, x, y, distancia) {
  const escala = escalaSegun(distancia);
  const cx = ancho / 2, cy = alto / 2;
  const px = cx + (x - cx) * escala;
  const py = cy + (y - cy) * escala;
  elemento.style.transform = `translate(${px + desvio[0]}px, ${py + desvio[1]}px) scale(${escala})`;
}
 
// Aparece al acercarse y se desvanece al pasar de largo
function opacidadSegun(distancia) {
  if (distancia < 0) return limitar(1 + distancia / 0.6, 0, 1);
  return limitar((3.6 - distancia) / 2, 0, 1);
}
 
function colocarPaneles(camara) {
  for (const e of escenas) {
    e.distancia = e.z - camara;
    e.opacidad = e.distancia > -PASADO ? opacidadSegun(e.distancia) : 0;
    e.panel.style.opacity = e.opacidad;
    // Lo que no se ve no debe poder pulsarse por error
    e.panel.style.pointerEvents = e.opacidad > 0.6 ? "auto" : "none";
    if (e.opacidad === 0) continue;
 
    e.y = e.arriba - limitar(scrollSuave - e.lectura, 0, e.sobra);
    colocar(e.panel, e.x, e.y, e.distancia);
  }
 
  // Las telarañas del menú se mueven con su recuadro
  for (const tela of telasMapa) {
    tela.x = (escenas[0].x + tela.dentroX - ancho / 2) / tamanoTela();
    tela.y = (escenas[0].y + tela.dentroY - alto / 2) / tamanoTela();
  }
}
 
function colocarCreditos(camara) {
  creditos.forEach((c, i) => {
    const distancia = c.z - camara;
    const visible = distancia > -PASADO ? opacidadSegun(distancia) : 0;
    c.elemento.style.opacity = visible;
    if (visible === 0) return;
    const caja = c.elemento;
    const x = i % 2 === 0 ? ancho * 0.1 : ancho * 0.9 - caja.offsetWidth;
    const y = alto * (i % 2 === 0 ? 0.3 : 0.5);
    colocar(caja, x, y, distancia);
  });
}
 
 
/* ---------- Dibujar ---------- */
 
// Lo que mide una telaraña cuando está a distancia 0
const tamanoTela = () => Math.max(ancho, alto) * 0.62;
 
// La luz se mueve poco a poco de una parada a la siguiente
function posicionLuz(camara) {
  const i = textos.findIndex((t) => t.z >= camara);
  if (i === -1) return [textos.at(-1).luzX, textos.at(-1).luzY];
  const b = textos[i], a = textos[Math.max(0, i - 1)];
  const t = limitar(1 - (b.z - camara) / SEPARACION, 0, 1);
  const suave = t * t * (3 - 2 * t);
  return [mezclar(a.luzX, b.luzX, suave), mezclar(a.luzY, b.luzY, suave)];
}
 
// Un degradado redondo que empieza donde está la luz
function degradado(pincel, [x, y], colores) {
  const luz = pincel.createRadialGradient(x, y, 0, x, y, Math.max(ancho * 0.85, alto * 0.8));
  for (const [sitio, color] of colores) luz.addColorStop(sitio, color);
  return luz;
}
 
function dibujarTela(pincel, tela, distancia) {
  const niebla = limitar(1 - distancia / VISTA, 0, 1) ** 2;
  if (niebla < 0.04) return;                     // casi invisible: no se dibuja
  const tamano = tamanoTela() * escalaSegun(distancia);
  const alPasar = limitar((distancia + 0.9) / 0.5, 0, 1);
 
  // Una matriz junta los tres cambios: mover, girar y agrandar
  const matriz = new DOMMatrix()
    .translate(ancho / 2 + tela.x * tamano + desvio[0], alto / 2 + tela.y * tamano + desvio[1])
    .rotate((tela.giro * 180) / Math.PI)
    .scale(tamano * (tela.reducir ?? 1), tamano * (tela.reducir ?? 1) * tela.aplastada);
  const enPantalla = new Path2D();
  enPantalla.addPath(tela.dibujo, matriz);
 
  // fillStyle ya tiene el degradado negro-gris: lo prepara dibujar()
  pincel.save();
  if (tela.enlace) pincel.fillStyle = HILO_DEL_MENU;
  pincel.globalAlpha = niebla * alPasar;
  pincel.fill(enPantalla);
  pincel.restore();
}
 
function dibujar(camara) {
  const luz = posicionLuz(camara);
  frente.clearRect(0, 0, ancho, alto);
  fondo.fillStyle = degradado(fondo, luz, COLORES_FONDO.map((c, i) => [[0, 0.25, 0.55, 0.85, 1][i], c]));
  fondo.fillRect(0, 0, ancho, alto);
 
  for (const pincel of [fondo, frente]) {
    pincel.fillStyle = degradado(pincel, luz, [[0, HILO_CON_LUZ], [0.42, HILO_CON_LUZ], [0.72, HILO_EN_SOMBRA], [1, "#33445a"]]);
  }
 
  // El texto más cercano separa lo que va detrás y delante
  const cercano = enViaje() ? textos.find((t) => t.z - camara > -PASADO) : null;
 
  for (const tela of telas) {
    const distancia = tela.z - camara;
    if (distancia > VISTA) continue;
    if (distancia < -0.9) break;                 // ya la hemos pasado
    if (tela.enlace && !enViaje()) continue;     // el menú normal no lleva telarañas
    const delante = cercano && tela.z < cercano.z;
    dibujarTela(delante ? frente : fondo, tela, distancia);
  }
}
 
 
/* ---------- El bucle de animación ---------- */
 
// Pide al navegador que llame a fotograma() antes de volver a pintar.
// Solo se pide si algo se mueve, para no gastar batería.
function pedirFotograma() {
  if (fotogramaPedido) return;
  fotogramaPedido = true;
  requestAnimationFrame(fotograma);
}
 
function fotograma(ahora) {
  fotogramaPedido = false;
  if (!enViaje()) {
    dibujar(-SEPARACION);                        // telarañas quietas de fondo
    mostrarVolver();
    return;
  }
 
  const segundos = Math.min((ahora - ultimoTiempo) / 1000, 0.05);
  ultimoTiempo = ahora;
  const suavizado = 1 - Math.exp(-segundos * 9);
 
  // Acercarse un poco cada vez al scroll real hace el movimiento suave
  scrollSuave = mezclar(scrollSuave, window.scrollY, suavizado);
  if (Math.abs(scrollSuave - window.scrollY) < 0.5) scrollSuave = window.scrollY;
 
  if (inicioIntro !== null) {
    camaraIntro = camaraSegunTiempo((ahora - inicioIntro) / 1000);
    if (camaraIntro > -0.02) terminarIntro();   // ya hemos llegado
  } else {
    camaraIntro = mezclar(camaraIntro, 0, suavizado * 0.6);
    if (camaraIntro > -0.002) {
      camaraIntro = 0;
      raiz.classList.remove("en-intro");
    }
  }
 
  let camara = camaraSegunScroll(scrollSuave) + camaraIntro;
  let oscuro = 0;
  desvio = [0, 0];
  if (salto) [camara, oscuro] = avanzarSalto(ahora);
 
  colocarPaneles(camara);
  if (raiz.classList.contains("en-intro")) colocarCreditos(camara);
  dibujar(camara);
  if (oscuro > 0) {                              // fundido a negro del salto
    frente.fillStyle = `rgba(2, 4, 11, ${oscuro})`;
    frente.fillRect(0, 0, ancho, alto);
  }
  mostrarVolver();
 
  const quieto = !salto && scrollSuave === window.scrollY && camaraIntro === 0;
  if (!quieto) pedirFotograma();
}
 
 
/* ---------- Saltos: entrar en una telaraña y volver ---------- */
 
// "tela" es la telaraña que se ha pulsado. Si no hay, es que volvemos al inicio.
function saltarA(escena, tela = null) {
  terminarIntro();
  salto = { escena, tela, empezo: performance.now(), mitad: false, camara: camaraSegunScroll(scrollSuave) };
  pedirFotograma();
}
 
// Tiene dos partes: salir de donde estás y, tras un fundido, llegar al destino.
// Devuelve dónde está la cámara y cuánto se oscurece la pantalla.
function avanzarSalto(ahora) {
  const { escena, tela } = salto;
  const segundos = Math.max(0, ahora - salto.empezo) / 1000;
 
  if (segundos < SEGUNDOS_ENTRAR) {
    const t = (segundos / SEGUNDOS_ENTRAR) ** 2; // cada vez más rápido
    if (!tela) return [salto.camara - 1.5 * t, t];
 
    // La cámara se mete por el centro de la telaraña pulsada
    const camara = salto.camara + 0.85 * t;
    const escala = escalaSegun(tela.z - camara);
    const centrar = limitar(t * 1.6, 0, 1);
    desvio = [-tela.x * tamanoTela() * escala * centrar, -tela.y * tamanoTela() * escala * centrar];
    return [camara, limitar((t - 0.5) * 2, 0, 1)];
  }
 
  if (!salto.mitad) {                            // con la pantalla en negro, cambiamos de sitio
    salto.mitad = true;
    actual = escenas.indexOf(escena);
    window.scrollTo({ top: posicionDeLectura(escena), behavior: "instant" });
    scrollSuave = window.scrollY;
  }
 
  const t = (segundos - SEGUNDOS_ENTRAR) / SEGUNDOS_LLEGAR;
  if (t >= 1) {
    salto = null;
    return [escena.z, 0];
  }
  const frenando = (1 - t) ** 3;
  const desde = tela ? -3.5 : 0.7;               // al volver, llegamos marcha atrás
  return [escena.z + desde * frenando, limitar(1 - t * 3, 0, 1)];
}
 
function cancelarSalto() {
  if (salto?.mitad) salto = null;                // si haces scroll, mandas tú
}
 
 
/* ---------- Intro ---------- */
 
function empezarIntro() {
  camaraIntro = Z_INTRO;
  inicioIntro = performance.now();
  raiz.classList.add("en-intro");
  botonSaltar.hidden = false;
  pedirFotograma();
}
 
// Sirve tanto si se acaba sola como si alguien la salta
function terminarIntro() {
  if (inicioIntro === null) return;
  inicioIntro = null;
  const teniaFoco = document.activeElement === botonSaltar;
  botonSaltar.hidden = true;
  if (teniaFoco) enfocar(escenas[0]);
  pedirFotograma();
}
 
 
/* ---------- Moverse por la página ---------- */
 
function enViaje() {
  return raiz.classList.contains("viaje");
}
 
// La sección que se está viendo ahora
function escenaActual() {
  if (enViaje()) {
    return escenas.findLast((e) => window.scrollY >= mezclar(e.empieza, e.lectura, 0.5)) || escenas[0];
  }
  const linea = alto * 0.4;
  return escenas.findLast((e) => e.seccion.getBoundingClientRect().top < linea) || escenas[0];
}
 
// El enlace de volver solo hace falta fuera del inicio
function mostrarVolver() {
  enlaceVolver.hidden = escenaActual() === escenas[0];
}
 
// Lleva el foco del teclado a una sección
function enfocar(escena) {
  escena.seccion.tabIndex = -1;
  escena.seccion.focus({ preventScroll: true });
}
 
// El punto del scroll donde el texto de una sección ya está quieto
const posicionDeLectura = (escena) => (escena === escenas[0] ? 0 : Math.ceil(escena.lectura) + 1);
 
function irA(escena, comportamiento = "smooth") {
  terminarIntro();
  gesto = false;
  if (enViaje()) {
    actual = escenas.indexOf(escena);
    window.scrollTo({ top: posicionDeLectura(escena), behavior: comportamiento });
  } else {
    escena.seccion.scrollIntoView();
  }
}
 
 
/* ---------- No quedarse a medias entre dos apartados ---------- */
 
// Dónde hay que parar en una sección. Si vienes de abajo y el texto es más
// alto que la pantalla, se para en el final del texto.
function paradaDe(numero, desdeAbajo) {
  const escena = escenas[numero];
  return posicionDeLectura(escena) + (desdeAbajo ? Math.floor(escena.sobra) : 0);
}
 
// Mientras dura un gesto no se puede pasar de la sección vecina
function frenarGesto() {
  if (!gesto) return;
  if (soloSaltarIntro) {
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  const siguiente = Math.min(actual + 1, escenas.length - 1);
  const anterior = Math.max(actual - 1, 0);
  if (siguiente !== actual && window.scrollY > paradaDe(siguiente, false)) {
    window.scrollTo({ top: paradaDe(siguiente, false), behavior: "instant" });
  } else if (anterior !== actual && window.scrollY < paradaDe(anterior, true)) {
    window.scrollTo({ top: paradaDe(anterior, true), behavior: "instant" });
  }
}
 
// Cuando el scroll se para: si estás en un texto, bien. Si estás a medio
// camino, seguimos hasta el apartado hacia el que ibas.
function terminarViaje() {
  if (!enViaje() || salto || dedoPuesto) return;
  gesto = false;
  soloSaltarIntro = false;
  const s = window.scrollY;
 
  const leyendo = escenas.findIndex((e, i) => s >= Math.floor(e.lectura) && (s <= e.salida || i === escenas.length - 1));
  if (leyendo !== -1) {
    actual = leyendo;
    return;
  }
  const siguiente = escenas.findIndex((e) => e.lectura > s);
  const bajando = actual < siguiente;
  const destino = bajando ? siguiente : siguiente - 1;
  window.scrollTo({ top: paradaDe(destino, !bajando), behavior: "smooth" });
}
 
function esperarPausa() {
  clearTimeout(avisoDePausa);
  avisoDePausa = setTimeout(terminarViaje, MILISEGUNDOS_DE_PAUSA);
}
 
 
/* ---------- Cambiar entre viaje y página normal ---------- */
 
function ponerModo(viaje) {
  const dondeEstaba = escenaActual();
  salto = null;
  if (!viaje) {
    terminarIntro();
    camaraIntro = 0;
    raiz.classList.remove("en-intro");
  }
  raiz.classList.toggle("viaje", viaje);
  botonModo.textContent = viaje ? "Ver sin animación" : "Ver con animación";
  medir();
  irA(dondeEstaba, "instant");
  scrollSuave = window.scrollY;
}
 
 
/* ---------- Eventos: qué pasa cuando alguien hace algo ---------- */
 
window.addEventListener("scroll", () => {
  if (enViaje()) {
    frenarGesto();
    esperarPausa();
  }
  pedirFotograma();
}, { passive: true });
 
window.addEventListener("resize", () => {
  // En el móvil, la barra del navegador cambia un poco el alto: se ignora
  const soloBarra = raiz.clientWidth === ancho && Math.abs(window.innerHeight - alto) < 120;
  if (soloBarra) return;
  const dondeEstaba = escenaActual();
  medir();
  if (enViaje() && inicioIntro === null) irA(dondeEstaba, "instant");
});
 
// Todos los enlaces internos (href="#algo")
document.addEventListener("click", (evento) => {
  const enlace = evento.target.closest('a[href^="#"]');
  const escena = enlace && escenas.find((e) => "#" + e.seccion.id === enlace.getAttribute("href"));
  if (!escena) return;
  evento.preventDefault();
  history.replaceState(null, "", enlace.getAttribute("href"));
  const tela = telasMapa.find((t) => t.enlace === enlace);
  if (enViaje() && (tela || escena === escenas[0])) saltarA(escena, tela);
  else irA(escena);
  enfocar(escena);
});
 
// Si con Tab llegas a un enlace de otro cuadro, la cámara viaja hasta él
document.addEventListener("focusin", (evento) => {
  if (!enViaje() || !evento.target.matches(":focus-visible")) return;
  const escena = escenas.find((e) => e.panel.contains(evento.target));
  if (!escena) return;
  terminarIntro();
  gesto = false;
  actual = escenas.indexOf(escena);
  // En los cuadros altos, baja hasta que el enlace quede a la vista
  const dentro = evento.target.getBoundingClientRect().top - escena.panel.getBoundingClientRect().top;
  const real = dentro / escalaSegun(Math.max(escena.distancia, -PASADO));
  const bajar = limitar(real - alto * 0.4, 0, escena.sobra);
  window.scrollTo({ top: posicionDeLectura(escena) + bajar, behavior: "smooth" });
});
 
botonSaltar.addEventListener("click", terminarIntro);
botonModo.addEventListener("click", () => ponerModo(!enViaje()));
 
// Quien hace scroll o pulsa Escape durante la intro también quiere saltarla
for (const tipo of ["wheel", "touchmove"]) {
  window.addEventListener(tipo, () => {
    if (!enViaje()) return;
    if (inicioIntro !== null) soloSaltarIntro = true;
    gesto = true;
    terminarIntro();
    cancelarSalto();
    esperarPausa();
  }, { passive: true });
}
window.addEventListener("touchstart", () => { dedoPuesto = true; }, { passive: true });
for (const tipo of ["touchend", "touchcancel"]) {
  window.addEventListener(tipo, (evento) => {
    dedoPuesto = evento.touches.length > 0;
    esperarPausa();
  }, { passive: true });
}
window.addEventListener("keydown", (evento) => {
  if (["Escape", "ArrowDown", "PageDown", "End", " "].includes(evento.key)
      && document.activeElement !== botonSaltar) terminarIntro();
});
 
 
/* ---------- Arranque ---------- */
 
// Hay gente a la que el movimiento le marea y lo desactiva en su sistema.
// A esas personas se les enseña directamente la página normal.
const prefiereCalma = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const escenaDelEnlace = escenas.find((e) => "#" + e.seccion.id === location.hash);
 
history.scrollRestoration = "manual";            // al recargar, empezar arriba
botonModo.hidden = false;
ponerModo(!prefiereCalma);
 
if (escenaDelEnlace) irA(escenaDelEnlace, "instant");
else if (!prefiereCalma) empezarIntro();
 
// Cuando terminan de cargar las fuentes cambian los tamaños: medir otra vez
document.fonts.ready.then(() => {
  medir();
  if (escenaDelEnlace) irA(escenaDelEnlace, "instant");
});
 
