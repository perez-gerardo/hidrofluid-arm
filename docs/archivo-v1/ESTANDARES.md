# ESTÁNDARES DE CÓDIGO — HIDROFLUID SERVICE AI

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
// FORMATO REAL (ResponseInterceptor en common/interceptors/response.interceptor.ts):
// Todos los endpoints exitosos devuelven:
{
  "exito": true,
  "datos": { ... },    // El resultado (array u objeto)
  "timestamp": "2026-06-09T..."
}

// En error (HttpExceptionFilter en common/filters/http-exception.filter.ts):
// OJO: NO lleva el campo "exito". El texto del error va en "mensaje", no en "error"
// ("error" es el nombre de la excepción, ej. "BadRequestException").
{
  "statusCode": 404,
  "error": "NotFoundException",
  "mensaje": "Cliente con id xyz no encontrado",
  "timestamp": "2026-06-09T...",
  "path": "/api/v1/clientes/xyz"
}
```

> **Importante para el frontend:** El interceptor de Axios en `apps/web/src/lib/api.ts`
> mapea automáticamente `res.data.datos → res.data`, así que en el frontend
> `response.data` ya es el objeto/array directamente, sin necesidad de `.datos`.
> Si ves código que hace `iaRes.data.data ?? iaRes.data`, es porque algunos endpoints
> anidados devuelven el dato dentro de `data` (hay inconsistencia en vistas antiguas).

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

### Eventos internos — Cómo desacoplar módulos (en vez de BullMQ)
```typescript
// En el service que origina el evento (NO en el controller)
this.eventEmitter.emit('ot.completada', { otId, clienteId, tecnicoId });

// En el service que reacciona (otro módulo, sin import directo entre ellos)
@OnEvent('ot.completada')
async handleOtCompletada(payload: { otId: string; clienteId: string; tecnicoId: string }) { ... }
```
> BullMQ se evaluó y se removió de este proyecto (dependencia `bullmq`/`@nestjs/bullmq`
> desinstalada) — nunca tuvo un `processor` real. Si una tarea futura sí necesita reintentos,
> backoff o ejecutarse fuera del ciclo de vida del request, evaluar reintroducirla en ese momento
> con un caso de uso concreto, no de forma especulativa.

## Next.js — Frontend

### Estructura feature-based (cómo realmente está construido el proyecto)
```
features/clientes/
└── components/
    └── CRMView.tsx   ← fetch + estado + JSX del módulo completo, sin hooks/services separados
```
No hay `hooks/`, `services/` ni `types/` por feature — el fetch vive directo en el componente
(vía `@/lib/api` o `cachedGet`/`serverFetch`) y los tipos de dominio compartidos están en
`apps/web/src/types/domain.ts`. Si un componente crece demasiado, dividir en sub-componentes
dentro del mismo `components/`, no extraer un hook separado solo por convención.

### Cómo hacer fetching de datos
```typescript
// dentro del propio *View.tsx — patrón real usado en todo el proyecto
const [clientes, setClientes] = useState<Cliente[]>([]);
const [loading, setLoading] = useState(true);

const cargar = useCallback(async () => {
  setLoading(true);
  try {
    const { data } = await cachedGet<Cliente[]>('/api/v1/clientes', { ttlMs: 90_000 });
    setClientes(data);
  } catch {
    setClientes([]);
  } finally {
    setLoading(false);
  }
}, []);

useEffect(() => { void cargar(); }, [cargar]);
```
`cachedGet` (en `@/lib/api`) es un cache en memoria de corta duración para evitar refetch
inmediato al navegar entre páginas — no usar `useEffect` + `axios` directo sin pasar por ahí en
vistas de listado.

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

### Cache Redis con invalidación — patrón real del proyecto
```typescript
// Leer con TTL
async listar(estado?: EstadoContenido) {
  const clave = `marketing:lista:${estado ?? 'todos'}`;
  const cacheado = await this.cache.obtener<ContenidoMarketing[]>(clave);
  if (cacheado) return cacheado;
  const resultado = await this.prisma.contenidoMarketing.findMany({ where: estado ? { estado } : {} });
  await this.cache.guardar(clave, resultado, 25_000); // TTL 25s
  return resultado;
}

// Invalidar — SIEMPRE usar eliminar(), NUNCA guardar(key, null, 0)
// Redis rechaza SET EX=0 con error "ERR invalid expire time in 'set' command"
private async invalidarCache() {
  const claves = ['marketing:lista:todos', ...Object.values(EstadoContenido).map(e => `marketing:lista:${e}`)];
  await this.cache.eliminar(...claves);  // emite DEL, no falla si la clave no existe
}
```
TTLs usados en el proyecto: dashboard = 20s, clientes = 20s, usuarios = 60s, marketing = 25s.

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
