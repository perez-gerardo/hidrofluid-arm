'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

// Las fotos viven en apps/web/public/login: antes se pedían a Cloudinary, un servicio que ya no se usa
// (si esa cuenta se cerraba, el login se quedaba sin imágenes).
const companyImages = [
  { src: '/login/empresa-1.jpg', alt: 'Servicio técnico de Hidrofluid' },
  { src: '/login/empresa-2.jpg', alt: 'Equipo técnico de Hidrofluid' },
  { src: '/login/empresa-3.jpg', alt: 'Mantenimiento realizado por Hidrofluid' },
];

// Aislado del formulario de login: el intervalo de 5s sólo re-renderiza este
// componente, no el formulario completo (validación, inputs, estado de envío).
export default function CompanyImageCarousel() {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentImageIndex((prev) => (prev + 1) % companyImages.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  const current = companyImages[currentImageIndex];
  const next = companyImages[(currentImageIndex + 1) % companyImages.length];

  return (
    <>
      {/* Solo la imagen activa y la siguiente se mantienen en el DOM para la transición suave */}
      {[current, next].map((image, i) => (
        <Image
          key={image.src}
          src={image.src}
          alt={image.alt}
          fill
          priority={i === 0}
          sizes="50vw"
          className={cn(
            'object-cover transition-opacity duration-1000 ease-in-out',
            image.src === current.src ? 'opacity-100' : 'opacity-0',
          )}
        />
      ))}
    </>
  );
}
