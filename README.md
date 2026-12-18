# Store Checkout API

API de una tienda con checkout de pago con tarjeta de crédito. La aplicación web vive en un repositorio aparte.

NestJS 11, TypeScript, PostgreSQL, TypeORM, neverthrow y Jest.

## En línea

| Qué | Enlace |
|---|---|
| Tienda | https://web-store-nodo.duckdns.org |
| API | https://api-store-nodo.duckdns.org/api/v1 |
| Swagger | https://api-store-nodo.duckdns.org/docs |
| OpenAPI en JSON, importable en Postman | https://api-store-nodo.duckdns.org/docs-json |

`web-store-nodo.duckdns.org` redirige a la tienda en CloudFront (https://d33aw5ocjw59ac.cloudfront.net), que también responde `/api` y `/docs`. Los pagos usan el Sandbox de la pasarela: solo funcionan con tarjetas de prueba.

## Ejecución local

Requisitos: Node.js 20.12 o superior y Docker.

```bash
npm install
cp .env.example .env
docker compose up -d
npm run start:dev
```

Completa en `.env` la URL y las llaves **Sandbox** de la pasarela (`PAYMENT_*`). Las migraciones, los productos y las cuentas de prueba se aplican al iniciar.

- API: `http://localhost:3000/api/v1`
- Swagger: `http://localhost:3000/docs`
- OpenAPI en JSON, importable en Postman: `http://localhost:3000/docs-json`

## Cuentas de demostración

| Tipo | Correo | Contraseña | Qué puede hacer |
|---|---|---|---|
| Cliente | `cliente@nodo.test` | `Cliente-2026` | Comprar y consultar sus compras |
| Premium | `premium@nodo.test` | `Premium-2026` | Lo mismo, con envío gratis |
| Administrador | `admin@nodo.test` | `Admin-2026` | Comprar y ver el resumen de las compras de todos |

Son cuentas públicas: usa datos de entrega ficticios y tarjetas de prueba.

El administrador no recibe direcciones ni datos de contacto, y tampoco puede abrir el detalle de compras ajenas.

Para probar desde Swagger, ejecuta primero `POST /session`. El navegador guarda la cookie y la envía en las demás solicitudes.

## Variables de entorno

| Variable | Uso |
|---|---|
| `PORT` | Puerto de la API |
| `CORS_ORIGINS` | Orígenes permitidos, separados por coma |
| `TRUST_PROXY_HOPS` | Proxies delante de la API: `0` en local, `2` en el servidor (CloudFront y Caddy) |
| `DATABASE_URL`, `DATABASE_SSL` | Conexión a PostgreSQL |
| `SESSION_TTL_MINUTES` | Duración de la sesión |
| `COOKIE_SECURE` | `false` solo en local, porque no hay HTTPS |
| `BASE_FEE_IN_CENTS`, `DELIVERY_FEE_IN_CENTS` | Tarifa base y envío, en centavos |
| `PAYMENT_API_URL` | URL Sandbox de la pasarela |
| `PAYMENT_PUBLIC_KEY`, `PAYMENT_PRIVATE_KEY`, `PAYMENT_INTEGRITY_SECRET` | Llaves Sandbox |
| `PAYMENT_TIMEOUT_MS` | Tiempo máximo de espera de la pasarela |

## Arquitectura

Arquitectura hexagonal. Las dependencias apuntan hacia el dominio.

```text
src
├── domain              Entidades y reglas de negocio como funciones puras
├── application
│   ├── ports           Contratos de repositorios, pasarela, contraseñas, reloj e identificadores
│   └── use-cases       Casos de uso encadenados con Result y ResultAsync (ROP)
└── infrastructure
    ├── http            Controladores, sesión, DTO, validaciones y traducción de errores
    ├── payments        Adaptador de la pasarela de pagos
    ├── persistence     Entidades, migraciones, seed y repositorios
    ├── system          Reloj, identificadores, contraseñas y conciliación periódica
    └── config          Variables de entorno validadas
```

## Modelo de datos

```mermaid
erDiagram
    ACCOUNTS ||--o{ SESSIONS : abre
    ACCOUNTS |o--o{ CUSTOMERS : registra
    ACCOUNTS |o--o{ TRANSACTIONS : compra
    PRODUCTS ||--o{ TRANSACTIONS : "se compra en"
    CUSTOMERS ||--o{ TRANSACTIONS : realiza
    TRANSACTIONS ||--|| DELIVERIES : genera
    PRODUCTS |o--o{ DELIVERIES : "se asigna a"

    ACCOUNTS {
        uuid id PK
        varchar email UK
        varchar full_name
        varchar role
        varchar password_hash
    }
    SESSIONS {
        char token_hash PK
        uuid account_id FK
        timestamptz expires_at
    }
    PRODUCTS {
        uuid id PK
        varchar model
        varchar name
        text description
        varchar color_name
        char color_hex
        boolean best_seller
        varchar image_url
        bigint price_in_cents
        integer stock
        integer reserved
    }
    CUSTOMERS {
        uuid id PK
        uuid account_id FK
        varchar full_name
        varchar email
        varchar phone
        uuid idempotency_key UK
    }
    TRANSACTIONS {
        uuid id PK
        uuid idempotency_key UK
        uuid account_id FK
        uuid product_id FK
        uuid customer_id FK
        integer quantity
        bigint product_amount_in_cents
        bigint base_fee_in_cents
        bigint delivery_fee_in_cents
        bigint total_in_cents
        char currency
        varchar status
        varchar status_message
        varchar payment_id UK
        varchar card_brand
        char card_last_four
        timestamptz created_at
        timestamptz payment_started_at
        timestamptz finalized_at
    }
    DELIVERIES {
        uuid id PK
        uuid transaction_id FK
        uuid product_id FK
        varchar status
        varchar address_line
        varchar city
        varchar region
        varchar postal_code
        varchar notes
    }
```

Los valores monetarios se guardan en centavos. Las unidades disponibles son `stock - reserved`.

Cada fila de `products` es una referencia que se puede comprar: un modelo en un color, con su propio precio y stock. `model` agrupa los colores de un mismo producto y `best_seller` marca el más vendido, que tiene un precio mayor.

## Endpoints

Todas las rutas llevan el prefijo `/api/v1`. Productos, sesión y estado son públicos; las demás rutas requieren iniciar sesión y solo muestran recursos de la propia cuenta.

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/session` | Inicia sesión y entrega la cookie |
| GET | `/session` | Cuenta de la sesión actual |
| DELETE | `/session` | Cierra la sesión |
| GET | `/products` | Lista los productos por color, con su precio y unidades disponibles |
| GET | `/products/:id` | Detalle de un producto |
| GET | `/products/:id/stock` | Unidades disponibles |
| POST | `/customers` | Registra un cliente; requiere `Idempotency-Key` |
| GET | `/customers/:id` | Consulta un cliente con sus datos enmascarados |
| PATCH | `/customers/:id` | Actualiza un cliente |
| GET | `/checkout/setup` | Tarifas, llave pública y documentos que acepta el cliente |
| POST | `/transactions` | Crea una transacción `PENDING`; requiere `Idempotency-Key` |
| GET | `/transactions` | Compras de la cuenta; el administrador ve el resumen de todas |
| GET | `/transactions/:id` | Consulta una transacción |
| POST | `/transactions/:id/payment` | Cobra la transacción con una tarjeta tokenizada |
| POST | `/transactions/:id/sync` | Actualiza el resultado desde la pasarela |
| GET | `/deliveries/:id` | Consulta una entrega |
| PATCH | `/deliveries/:id` | Cambia la dirección antes del pago |
| GET | `/health` | Estado de la API y la base de datos |

Los errores de negocio responden `{ statusCode, code, message }`.

## Idempotencia

- `POST /customers` y `POST /transactions` exigen el encabezado `Idempotency-Key` (UUID). Repetir la solicitud con la misma clave devuelve el mismo recurso, también si llegan al mismo tiempo; con otros datos responde `409 IDEMPOTENCY_CONFLICT`. La clave es única en la base de datos.
- El pago bloquea la fila de la transacción: un segundo intento no vuelve a cobrar y devuelve el estado actual. La pasarela recibe el id de la transacción como referencia única.
- Confirmar un resultado ya final no cambia nada: el stock se descuenta y la reserva se libera una sola vez.
- La web genera una clave por compra y la guarda junto al pedido: si la página se recarga o la red falla, el reintento reusa el mismo cliente, la misma transacción y el mismo pago.

## Flujo de pago

1. El navegador tokeniza la tarjeta directamente en la pasarela.
2. La API crea la transacción en `PENDING`, junto con su entrega.
3. Al pagar, reserva las unidades y envía el cobro firmado.
4. Si se aprueba, descuenta el stock y asigna el producto a la entrega. Si falla, libera la reserva.
5. Si la pasarela no responde, la transacción sigue en `PENDING` y se concilia por referencia cada 30 segundos.

## Seguridad

- El número de la tarjeta y el CVC nunca llegan a la API; solo se guardan la marca y los últimos cuatro dígitos.
- Las contraseñas se guardan con scrypt y un salt por cuenta. La sesión viaja en una cookie `HttpOnly`, `Secure` y `SameSite=Strict`, y en la base de datos solo queda su hash.
- La clave de idempotencia y los bloqueos de fila evitan cobros dobles y sobreventa.
- Los cuerpos con campos desconocidos se rechazan y su tamaño está limitado.
- Encabezados de seguridad con Helmet, CORS por lista de orígenes y límite de solicitudes por IP.
- Los secretos se leen de variables de entorno y no se versionan.

| OWASP Top 10 (2025) | Cómo se aplica |
|---|---|
| A01 Control de acceso | Sesión obligatoria y recursos filtrados por cuenta; uno ajeno responde 404 |
| A02 Configuración insegura | Variables validadas al iniciar, encabezados de seguridad y contenedor sin usuario root |
| A03 Cadena de suministro | Versiones fijadas en `package-lock.json` y revisión con `npm audit` |
| A04 Fallas criptográficas | HTTPS, scrypt y sesiones guardadas como hash |
| A05 Inyección | Consultas parametrizadas y validación de cada entrada |
| A06 Diseño inseguro | Tarjeta tokenizada, idempotencia y reserva de stock |
| A07 Autenticación | Mensaje único ante credenciales erróneas, límite de intentos y sesiones que vencen |
| A08 Integridad | Cobros firmados y resultado verificado con la pasarela |
| A09 Registro y alertas | Los errores se registran sin exponer detalles al cliente; no hay alertas automáticas |
| A10 Condiciones excepcionales | Si la pasarela no responde, el pago queda pendiente y se concilia |

## Despliegue

```
Navegador ──HTTPS──► CloudFront ──► S3 (web)
                         └── /api, /docs ──HTTPS──► EC2: Caddy ─► API ─► PostgreSQL
```

- `deploy/aws.yml` (CloudFormation) crea el bucket privado de la web, la distribución de CloudFront con los encabezados de seguridad, los roles de despliegue para GitHub y el rol de la EC2 para Systems Manager.
- `deploy/compose.yml` levanta PostgreSQL, la API y Caddy en la EC2. Caddy obtiene y renueva el certificado, solo acepta como proxy las IP de CloudFront y redirige el dominio de la web a CloudFront.
- Solo quedan publicados los puertos 80 y 443. GitHub no usa SSH ni llaves guardadas: obtiene credenciales temporales por OIDC.

### Despliegue continuo

Cada `push` a `main` ejecuta en GitHub Actions el lint, las pruebas con cobertura, la compilación y `npm audit`. Si todo pasa, el flujo pide a la EC2, mediante Systems Manager, actualizar el código y ejecutar `deploy/deploy.sh`, que reconstruye solo lo que cambió. Las solicitudes de cambio solo corren las pruebas.

### Puesta en marcha (una sola vez)

1. Crea una EC2 Ubuntu con IP elástica, puertos 80 y 443 abiertos y el 22 solo para tu IP. Apunta los dominios de la API y de la web a esa IP.
2. En CloudFormation, crea una pila con `deploy/aws.yml`. Indica el dominio de la API, la instancia y la URL de la pasarela. Si la cuenta ya tiene el proveedor OIDC de GitHub, usa `CreateGitHubOidcProvider=false`.
3. Asocia a la EC2 el perfil de instancia `ApiInstanceProfileName` de las salidas de la pila: EC2 → Acciones → Seguridad → Modificar el rol de IAM.
4. En la EC2, instala Docker, clona el repositorio y completa las variables. `WEB_URL` es la salida `WebUrl` de la pila:

```bash
sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
sudo git clone https://github.com/joelalbino19/store-checkout-api.git /opt/store-checkout-api
cd /opt/store-checkout-api/deploy
sudo cp .env.example .env
sudo nano .env
sudo sh deploy.sh
```

5. En cada repositorio de GitHub, en Settings → Environments, crea el entorno `production` con estas variables:

| Repositorio | Variables |
|---|---|
| API | `AWS_REGION`, `AWS_DEPLOY_ROLE_ARN` (salida `ApiDeployRoleArn`), `API_INSTANCE_ID` |
| Web | `AWS_REGION`, `AWS_DEPLOY_ROLE_ARN` (salida `WebDeployRoleArn`), `WEB_BUCKET`, `DISTRIBUTION_ID` |

Genera `DATABASE_PASSWORD` con `openssl rand -hex 24`. Para usar un certificado propio en la API, copia los archivos en `deploy/certs` y define en `.env`:

```bash
TLS_FILES="/certs/cert.pem /certs/key.pem"
```

`cert.pem` debe incluir la cadena completa.

## Pruebas

```bash
npm test
npm run test:cov
```

94 pruebas unitarias con Jest. El umbral mínimo de 80% se exige en la configuración.

| Sentencias | Ramas | Funciones | Líneas |
|---|---|---|---|
| 100% | 99.38% | 100% | 100% |
