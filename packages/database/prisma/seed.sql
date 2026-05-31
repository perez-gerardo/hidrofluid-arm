INSERT INTO users (id, email, password, nombre, apellido, telefono, rol, activo, "createdAt", "updatedAt")
VALUES
  (gen_random_uuid()::text, 'admin@hidrofluid.com', '$2b$10$c0mdVOfRL2y6AbXw2iSsLecu7zBtTQymge3/JBMEw5hLNfrWfW0RS', 'Gerardo', 'Perez', '999888777', 'ADMIN', true, NOW(), NOW()),
  (gen_random_uuid()::text, 'gerente@hidrofluid.com', '$2b$10$xohl91ewevvGPoVML/luLeFdtbAQ8LtsIb6MRdkdNCdNlRQMpPSRe', 'Santiago', 'Salas', '988776655', 'GERENTE', true, NOW(), NOW()),
  (gen_random_uuid()::text, 'tecnico@hidrofluid.com', '$2b$10$n7s8NPB8MeeFr/YRR.ojIem2s2LYrdSK9STAQRnOSQVC8TGOUIiN6', 'Carlos', 'Quispe', '977665544', 'TECNICO', true, NOW(), NOW()),
  (gen_random_uuid()::text, 'hidrofluid@hotmail.com', '$2b$10$uCXrYYHJ7tWvyx5TLmfYxelln5r34ldCbIMOwep4gvsQMWR/rtXbi', 'Jefe', 'Hidrofluid', '999000111', 'ADMIN', true, NOW(), NOW())
ON CONFLICT (email) DO NOTHING;
