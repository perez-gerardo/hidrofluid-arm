# 📐 ESTÁNDARES DE CÓDIGO — HIDROFLUID SERVICE AI

## TypeScript — Reglas universales
- **`any` está prohibido** — usar tipos específicos o `unknown` con type guards
- **Interfaces para tipos de dominio, Types para uniones/utilidades**
- **Nombres:** PascalCase para clases/interfaces, camelCase para variables/funciones, UPPER_SNAKE para constantes
- **No commitear código con errores de TypeScript**

## NestJS — Backend

### Estructura de un módulo (seguir siempre)
```typescript
// controller: solo HTTP, sin lógica
@Controller('clientes')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClientesController {
  constructor(private readonly clientesService: ClientesService) {}

  @Get()
  @Roles(Rol.ADMIN, Rol.GERENTE)
  findAll(@Query() filters: FilterClienteDto) {
    return this.clientesService.findAll(filters);
  }

  @Post()
  @Roles(Rol.ADMIN)
  create(@Body() dto: CreateClienteDto) {
    return this.clientesService.create(dto);
  }
}
```

```typescript
// service: toda la lógica de negocio
@Injectable()
export class ClientesService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(filters: FilterClienteDto) {
    return this.prisma.cliente.findMany({
      where: {
        activo: true,
        ...(filters.nombre && {
          nombre: { contains: filters.nombre, mode: 'insensitive' }
        }),
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}
```

### DTOs — Validación obligatoria
```typescript
import { IsString, IsEmail, IsOptional, IsEnum, MinLength } from 'class-validator';
import { TipoCliente } from '@prisma/client';

export class CreateClienteDto {
  @IsEnum(TipoCliente)
  tipoCliente: TipoCliente;

  @IsString()
  @MinLength(2)
  nombre: string;

  @IsEmail()
  @IsOptional()
  email?: string;

  @IsString()
  @IsOptional()
  ruc?: string;
}
```

### Response format — SIEMPRE usar este interceptor
```typescript
// Todos los endpoints devuelven este formato:
{
  "data": { ... },     // El resultado
  "meta": {            // Paginación si aplica
    "total": 42,
    "page": 1,
    "limit": 20
  }
}
// En error:
{
  "error": "Mensaje legible",
  "code": "CLIENTE_NOT_FOUND",
  "statusCode": 404
}
```

### Guards — Cómo proteger endpoints
```typescript
// En module — aplicar globalmente o por controller
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Rol.ADMIN, Rol.GERENTE)

// Obtener usuario del request
@Get('perfil')
getProfile(@CurrentUser() user: UserPayload) {
  return user;
}
```

### BullMQ — Cómo encolar jobs
```typescript
// En el service (NO en el controller)
await this.emailQueue.add(
  'notificacion-ot-completada',
  { clienteEmail, ordenNumero, clienteNombre },
  { attempts: 3, backoff: { type: 'exponential', delay: 2000 } }
);
// SIEMPRE incluir retry policy
```

## Next.js — Frontend

### Estructura feature-based (obligatoria)
```
features/clientes/
├── components/ClienteTable.tsx   ← UI pura, recibe props
├── hooks/useClientes.ts          ← Lógica de fetch y estados
├── services/clientes.api.ts      ← Calls a la API
└── types/cliente.types.ts        ← Tipos específicos del feature
```

### Cómo hacer fetching de datos
```typescript
// hooks/useClientes.ts
export function useClientes(filters: ClienteFilters) {
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    clientesApi.getAll(filters, controller.signal)
      .then(setClientes)
      .catch(err => {
        if (!controller.signal.aborted) setError(err.message);
      })
      .finally(() => setLoading(false));

    return () => controller.abort(); // cleanup
  }, [filters]);

  return { clientes, loading, error };
}
```

### Formularios con React Hook Form + Zod
```typescript
const schema = z.object({
  nombre: z.string().min(2, 'Mínimo 2 caracteres'),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  tipoCliente: z.enum(['EMPRESA', 'PERSONA_NATURAL']),
});

type FormValues = z.infer<typeof schema>;

export function ClienteForm({ onSubmit }: Props) {
  const form = useForm<FormValues>({ resolver: zodResolver(schema) });
  // ...
}
```

### SSE — Dashboard en tiempo real
```typescript
useEffect(() => {
  const es = new EventSource('/api/dashboard/stream', {
    // Con credenciales para JWT
  });
  es.onmessage = (e) => setKpis(JSON.parse(e.data));
  es.onerror = () => es.close();
  return () => es.close();
}, []);
```

## Convenciones de commits (Conventional Commits)
```
feat: add cotizacion PDF generation
fix: resolve JWT expiry on refresh
chore: update Prisma schema with equipo entity
refactor: extract OT number generation to service
test: add unit tests for clientes service
docs: update agent context with RBAC table
```

## Nombrado de archivos
```
NestJS:   clientes.service.ts / clientes.controller.ts / create-cliente.dto.ts
Next.js:  ClienteTable.tsx / useClientes.ts / clientes.api.ts
Prisma:   schema.prisma (siempre en packages/database/)
Tests:    clientes.service.spec.ts / clientes.e2e-spec.ts
```
