'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const companyImages = [
  {
    src: 'https://res.cloudinary.com/dv5xr5pyk/image/upload/v1774996731/623461832_122147522696956293_7930199829809806183_n_xovigs.jpg',
    alt: 'Servicio tecnico de Hidrofluid',
  },
  {
    src: 'https://res.cloudinary.com/dv5xr5pyk/image/upload/v1774995537/627721114_122148381434956293_2534624074246922504_n_optyyd.jpg',
    alt: 'Equipo tecnico de Hidrofluid',
  },
  {
    src: 'https://res.cloudinary.com/dv5xr5pyk/image/upload/v1774995517/625862263_122148381338956293_7979244023650224927_n_k9pgef.jpg',
    alt: 'Mantenimiento realizado por Hidrofluid',
  },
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
