import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { enlaceWhatsApp } from '../data/hidrofluid';

gsap.registerPlugin(ScrollTrigger);

const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Desplazamiento suave (Lenis) sincronizado con GSAP ScrollTrigger ── */
let lenis: Lenis | null = null;
if (!reducido) {
  lenis = new Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((tiempo) => lenis?.raf(tiempo * 1000));
  gsap.ticker.lagSmoothing(0);
}

/* ── Aparición al entrar en pantalla: IntersectionObserver, nunca un listener de scroll ── */
const aparecer = new IntersectionObserver(
  (entradas) => {
    for (const e of entradas) {
      if (e.isIntersecting) {
        e.target.classList.add('is-visible');
        aparecer.unobserve(e.target);
      }
    }
  },
  { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
);
document.querySelectorAll('.reveal').forEach((el) => aparecer.observe(el));

/* ── Frase destacada: cada palabra se enciende al cruzar la línea de lectura (al 65 % de la pantalla) ── */
const palabras = document.querySelectorAll<HTMLElement>('[data-frase] .palabra');
if (palabras.length > 0) {
  const lectura = new IntersectionObserver(
    (entradas) => {
      for (const e of entradas) {
        // Encendida si ya cruzó la línea (está sobre ella o por encima de la pantalla); apagada si aún no llega
        const cruzada = e.isIntersecting || e.boundingClientRect.top < 0;
        e.target.classList.toggle('activa', cruzada);
      }
    },
    { rootMargin: '0px 0px -35% 0px', threshold: 0 },
  );
  palabras.forEach((p) => lectura.observe(p));
}

/* ── Menú de pantalla completa ── */
const cabecera = document.querySelector<HTMLElement>('[data-cabecera]');
const botonMenu = document.querySelector<HTMLButtonElement>('[data-menu-boton]');
function menu(abrir: boolean) {
  if (!cabecera || !botonMenu) return;
  cabecera.classList.toggle('menu-abierto', abrir);
  botonMenu.setAttribute('aria-expanded', String(abrir));
  botonMenu.setAttribute('aria-label', abrir ? 'Cerrar menú' : 'Abrir menú');
  if (abrir) lenis?.stop();
  else lenis?.start();
  document.documentElement.classList.toggle('overflow-hidden', abrir);
}
botonMenu?.addEventListener('click', () => menu(!cabecera?.classList.contains('menu-abierto')));
document.querySelectorAll('[data-menu-enlace]').forEach((a) => a.addEventListener('click', () => menu(false)));
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') menu(false);
});

/* ── Enlaces de ancla con el desplazamiento suave ── */
document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const destino = a.getAttribute('href');
    if (!destino || destino === '#' || !lenis) return;
    const el = document.querySelector<HTMLElement>(destino);
    if (!el) return;
    e.preventDefault();
    lenis.scrollTo(el, { offset: destino === '#inicio' ? 0 : -16 });
  });
});

/* ── Paseo con el scroll: la posición del scroll fija qué foto y qué texto se ven ── */
const mundo = document.querySelector<HTMLElement>('[data-mundo]');
if (mundo && !reducido) {
  const fotos = [...mundo.querySelectorAll<HTMLElement>('[data-foto]')];
  const textos = [...mundo.querySelectorAll<HTMLElement>('[data-texto]')];
  const marcas = [...mundo.querySelectorAll<HTMLElement>('[data-marca]')];
  const progreso = mundo.querySelector<HTMLElement>('[data-progreso]');
  const paradas = fotos.length;

  /** `pos` va de 0 (primera parada) a paradas-1 (última); los valores intermedios mezclan dos paradas */
  const pintar = (p: number) => {
    const pos = p * (paradas - 1);
    fotos.forEach((foto, i) => {
      const cercania = Math.max(0, 1 - Math.abs(pos - i));
      foto.style.opacity = String(cercania);
      // Se acerca despacio mientras está a la vista y se desplaza un poco en sentido contrario al scroll
      foto.style.transform = `translateY(${(i - pos) * -2}%) scale(${1 + (1 - cercania) * 0.08})`;
    });
    textos.forEach((texto, i) => {
      const cercania = Math.min(1, Math.max(0, (0.5 - Math.abs(pos - i)) * 4)); // nunca dos textos a la vez
      texto.style.opacity = String(cercania);
      texto.style.transform = `translateY(${(i - pos) * 48}px)`;
      texto.style.pointerEvents = cercania > 0.5 ? 'auto' : 'none';
    });
    marcas.forEach((m, i) => m.classList.toggle('activa', Math.round(pos) === i));
    if (progreso) progreso.style.transform = `scaleX(${p})`;
  };

  pintar(0);
  ScrollTrigger.create({
    trigger: mundo,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: (self) => pintar(self.progress),
  });
}

/* ── Formulario de cotización: valida en el navegador y abre WhatsApp con el mensaje armado ── */
const form = document.querySelector<HTMLFormElement>('[data-form]');
if (form) {
  const estado = form.querySelector<HTMLElement>('[data-estado]');
  const error = (campo: string, mensaje: string) => {
    const el = form.querySelector<HTMLElement>(`[data-error="${campo}"]`);
    const input = form.elements.namedItem(campo) as HTMLElement | null;
    if (el) el.textContent = mensaje;
    input?.setAttribute('aria-invalid', mensaje ? 'true' : 'false');
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const datos = new FormData(form);
    const nombre = String(datos.get('nombre') ?? '').trim();
    const telefono = String(datos.get('telefono') ?? '').replace(/\D/g, '');
    const servicio = String(datos.get('servicio') ?? '').trim();
    const detalle = String(datos.get('detalle') ?? '').trim();

    error('nombre', nombre.length >= 3 ? '' : 'Escribe tu nombre, de al menos 3 letras.');
    error('telefono', /^9\d{8}$/.test(telefono) ? '' : 'Escribe un celular de 9 dígitos que empiece con 9.');
    error('servicio', servicio ? '' : 'Elige qué equipo necesita atención.');
    if (nombre.length < 3 || !/^9\d{8}$/.test(telefono) || !servicio) {
      if (estado) estado.textContent = '';
      form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
      return;
    }

    const mensaje = [
      'Hola, quiero pedir una cotización de servicio técnico.',
      `Nombre: ${nombre}`,
      `Celular: ${telefono}`,
      `Necesito: ${servicio}`,
      detalle && `Detalle: ${detalle}`,
    ]
      .filter(Boolean)
      .join('\n');
    const ventana = window.open(enlaceWhatsApp(mensaje), '_blank', 'noopener,noreferrer');
    if (estado) {
      estado.textContent = ventana
        ? 'Se abrió WhatsApp con tu mensaje. Envíalo y te respondemos por ahí.'
        : 'Tu navegador bloqueó la ventana. Escríbenos directamente al 946 897 942.';
    }
  });

  // Quita el error de un campo en cuanto la persona lo corrige
  form.addEventListener('input', (e) => {
    const campo = (e.target as HTMLInputElement).name;
    if (campo) error(campo, '');
  });
}
