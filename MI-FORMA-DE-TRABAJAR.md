# Mi forma de trabajar — Stack, estructura y convenciones

Este documento describe cómo encaro mis proyectos de **React Native + Expo**. Sirve como referencia para mí y como guía para cualquier persona (o IA) que colabore en el código. Está basado en patrones reales que aplico de forma consistente en mis proyectos (ej: Gimnistra).

---

## 1. Stack base

| Capa               | Herramienta                                                     | Notas                                                                                                         |
| ------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Framework          | **React Native + Expo (managed)**                               | Uso Expo SDK actual, evito eject. Builds vía **EAS** (`eas.json` con canales `dev`, `preview`, `production`). |
| Lenguaje           | **TypeScript**                                                  | `strict: true`. Path alias `@/*` apuntando a la raíz del proyecto.                                            |
| Routing            | **Expo Router** (file-based)                                    | Grupos de rutas con paréntesis: `(auth)`, `(main)`. `app/index.tsx` decide a dónde mandar al usuario.         |
| Navegación interna | React Navigation (Drawer / Bottom Tabs según el caso)           | Configurado dentro del `_layout.tsx` del grupo correspondiente.                                               |
| Estado global      | **Redux Toolkit** + `react-redux`                               | Slices por dominio, generalmente uno solo (`authSlice`) si el dominio es chico.                               |
| HTTP               | **Axios**                                                       | Instancia única con interceptores.                                                                            |
| Persistencia local | `@react-native-async-storage/async-storage`                     | Encapsulado en `utils/storageUtils.ts`.                                                                       |
| Estilos            | `StyleSheet.create` + **`react-native-normalize`**              | Un archivo de estilos por pantalla, paleta interna por archivo o desde `constants/Colors.ts`.                 |
| Íconos             | `@expo/vector-icons` (Ionicons principalmente) + `lucide-react` |                                                                                                               |
| Cámara / imágenes  | `expo-camera` + `expo-image-manipulator` + `expo-image`         | Modal de cámara reutilizable.                                                                                 |
| Gráficos           | `react-native-chart-kit`                                        | Para dashboards.                                                                                              |
| Debug              | **Reactotron** (`reactotron-react-native` + `reactotron-redux`) | Sólo en dev (`ReactotronConfig.js`).                                                                          |
| Linter             | ESLint (`expo lint`)                                            |                                                                                                               |

---

## 2. Estructura de carpetas

Sigo una estructura plana y predecible. Cada carpeta tiene una responsabilidad clara y no mezclo capas.

```
proyecto/
├── app/                    # Expo Router — sólo pantallas y layouts
│   ├── _layout.tsx         # Provider raíz (Redux, fonts, theme)
│   ├── index.tsx           # Splash / decisión de ruta inicial
│   ├── (auth)/             # Grupo de pantallas de autenticación
│   │   ├── _layout.tsx
│   │   ├── login.tsx
│   │   ├── register.tsx
│   │   ├── validate-code.tsx
│   │   └── forgot-password.tsx
│   └── (main)/             # Grupo de pantallas autenticadas
│       ├── _layout.tsx     # Drawer
│       ├── dashboard.tsx
│       ├── attendance.tsx
│       └── ...
│
├── components/             # Componentes presentacionales/reutilizables
│   ├── common/             # Genéricos transversales (Skeletons, Spinner, etc.)
│   ├── ui/                 # Primitivos visuales (botones, inputs, etc.)
│   ├── attendance/         # Subcarpeta por dominio/pantalla
│   ├── staff/
│   ├── membership/
│   ├── inventory/
│   ├── login/
│   ├── RoleGuard.tsx       # Guards y wrappers globales en la raíz
│   ├── PlanGuard.tsx
│   ├── ErrorBoundary.tsx
│   └── ModalCamera.tsx
│
├── hooks/                  # Custom hooks
│   ├── auth/
│   │   └── useAuth.ts
│   ├── useStaff.ts
│   ├── useMembership.ts
│   ├── useThemeColor.ts
│   └── useColorScheme.ts
│
├── services/               # Capa de comunicación externa
│   ├── httpClient.ts       # Instancia Axios + interceptores
│   ├── constants.ts        # BASE_URL, timeouts, códigos
│   └── api/
│       ├── index.ts        # Re-export: `export const api = { auth, staff, ... }`
│       ├── auth.ts
│       ├── staff.ts
│       └── ...             # Un archivo por dominio
│
├── store/                  # Redux
│   ├── index.ts            # configureStore + tipos RootState / AppDispatch
│   └── slices/
│       └── authSlice.ts
│
├── styles/                 # Estilos por pantalla
│   ├── dashboard.styles.ts
│   ├── attendance.styles.ts
│   └── ...
│
├── utils/                  # Helpers puros, sin React
│   ├── storageUtils.ts
│   ├── dateHelper.ts
│   └── formatter.ts
│
├── types/                  # Tipos compartidos transversales
│   └── dates.ts
│
├── constants/              # Constantes globales (colores, enums)
│   └── Colors.ts
│
├── assets/                 # Imágenes, fuentes, íconos
├── scripts/                # Scripts auxiliares (reset-project, etc.)
├── app.json
├── eas.json
├── tsconfig.json           # Con paths "@/*": ["./*"]
└── package.json
```

### Reglas de oro

- **`app/` no contiene lógica**: las pantallas son finas, sólo arman layout + hooks + componentes.
- **Un archivo por dominio** en `services/api/`. Nunca un archivo mega-`api.ts`.
- **Una carpeta por dominio** en `components/` cuando hay más de 1-2 componentes específicos de esa pantalla.
- **`common/` vs `ui/`**: `ui/` son primitivos puramente visuales (botón, input). `common/` son patrones compuestos reutilizables (skeletons, spinners, vacíos).

---

## 3. Routing con Expo Router

- File-based, agrupando con paréntesis `(group)` para layouts compartidos sin meter segmento en la URL.
- `app/index.tsx` es siempre la entrada lógica: lee token de AsyncStorage, valida conectividad y redirige a `(auth)/login` o `(main)/...`.
- Cada grupo tiene su `_layout.tsx` que define el navigator (Stack para auth, Drawer para main).

```tsx
// app/index.tsx
useEffect(() => {
	(async () => {
		const token = await getData("userToken");
		router.replace(token ? "/(main)/dashboard" : "/(auth)/login");
	})();
}, []);
```

---

## 4. Estado global — Redux Toolkit

Uso Redux **sólo para estado realmente global** (sesión, datos del negocio, rol). Para estado de pantalla uso `useState` + custom hook.

```ts
// store/index.ts
const store = configureStore({
	reducer: { auth: authReducer },
	middleware: (getDefault) => getDefault({ serializableCheck: false }),
	devTools: process.env.NODE_ENV !== "production",
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
```

- El `Provider` se monta en `app/_layout.tsx`.
- Slices con `createSlice`, una acción por evento (`loginStart`, `loginSuccess`, `loginFailure`, `logout`).
- Selectores inline con `useSelector((state: RootState) => state.auth.userData)`. Si se repite mucho, lo extraigo a una constante.

---

## 5. Capa HTTP — Axios con interceptores

`services/httpClient.ts` es la única instancia de Axios. Todo lo demás la importa.

- **Request interceptor**: inyecta `Authorization: Bearer <token>` leyendo de AsyncStorage.
- **Response interceptor**: maneja timeout, network error y `401` (limpia storage + dispara `logout` del slice).
- Mensajes de error normalizados en español.
- Constantes (`BASE_URL_API`, `REQUEST_TIMEOUT`, etc.) en `services/constants.ts`.

### Estructura de `services/api/`

Cada dominio expone un objeto con métodos:

```ts
// services/api/staff.ts
export const staff = {
	getAll: () => httpClient.get("/staff").then((r) => r.data),
	getById: (id: string) => httpClient.get(`/staff/${id}`).then((r) => r.data),
	create: (data: CreateStaffData) =>
		httpClient.post("/staff", data).then((r) => r.data),
	// ...
};
```

Y se agrupan en un único `api`:

```ts
// services/api/index.ts
export const api = {
	auth,
	users,
	attendance,
	inventory,
	membership,
	movements,
	staff,
} as const;

export type Api = typeof api;
```

Así desde cualquier hook llamo `api.staff.getAll()` y tengo autocompletado completo.

---

## 6. Custom hooks — patrón estándar

Los hooks son **mi capa de lógica de negocio del lado cliente**. Las pantallas casi no tienen `useEffect` propios: consumen hooks que ya devuelven `data`, `loading`, `error` y acciones.

### Patrón base de un hook de dominio

```ts
export function useStaff() {
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [staffList, setStaffList] = useState<Staff[]>([]);

	const clearError = useCallback(() => setError(null), []);

	const fetchStaff = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const data = await api.staff.getAll();
			const arr = Array.isArray(data) ? data : [];
			setStaffList(arr);
			return arr;
		} catch (err: any) {
			const msg =
				err?.response?.data?.message ||
				err?.message ||
				"Error al obtener trabajadores";
			setError(msg);
			setStaffList([]);
			throw new Error(msg);
		} finally {
			setLoading(false);
		}
	}, []);

	return { loading, error, staffList, fetchStaff, clearError };
}
```

### Convenciones de hooks

- Nombre siempre `use<Dominio>` (`useAuth`, `useStaff`, `useMembership`).
- Todas las acciones envueltas en `useCallback` para que sean estables.
- Devuelven SIEMPRE: `loading`, `error`, `data`, acciones, y un `clearError`.
- `try / catch / finally` consistente. El `catch` arma el mensaje desde:
  `err?.response?.data?.message || err?.message || "Mensaje por defecto"`.
- Defensivo con datos del backend: `Array.isArray(data) ? data : []`.
- Hooks que interactúan con Redux (`useAuth`) usan `useDispatch` + `useSelector` y exponen una API limpia (`login`, `logout`, `isAuthenticated`, `userData`).
- Cuando el dominio crece, se agrupan en subcarpetas: `hooks/auth/useAuth.ts`.

---

## 7. Componentes

### Separación por responsabilidad

- **`app/<pantalla>.tsx`**: orquesta. Llama hooks, arma layout con componentes.
- **`components/<dominio>/<Componente>.tsx`**: presentacional, recibe props tipadas, no llama a la API.
- **`components/common/`**: reutilizables transversales (`LoadingSpinner`, `SkeletonLoader`, `DashboardSkeleton`).
- **`components/ui/`**: primitivos visuales.

### Patrón estándar de componente

```tsx
import { Staff } from "@/services/api/staff";
import { RootState } from "@/store";
import styles from "@/styles/staff.styles";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useSelector } from "react-redux";

interface StaffCardProps {
	staff: Staff;
	onEdit: (staff: Staff) => void;
	onDelete: (id: string) => void;
}

const StaffCard: React.FC<StaffCardProps> = ({ staff, onEdit, onDelete }) => {
	const role = useSelector((s: RootState) => s.auth.userData?.client?.role);
	// ... lógica de UI
	return <View style={styles.card}>{/* ... */}</View>;
};

export default StaffCard;
```

### Reglas

- Componente nombrado en PascalCase, archivo igual al nombre del componente.
- `interface ComponentProps` declarada justo arriba del componente.
- `React.FC<Props>` con destructuring de props.
- Importo estilos desde `@/styles/<pantalla>.styles`, NO defino StyleSheet inline en el componente salvo cosas dinámicas mínimas.
- `useSelector` con tipo `RootState` siempre.
- Guards de rol (`RoleGuard`) y plan (`PlanGuard`) envuelven secciones sensibles desde la pantalla, no desde el componente.

### Modales

Los modales viven en la carpeta de su dominio (`components/staff/StaffModal.tsx`, `components/inventory/CreateProductModal.tsx`). Reciben `visible` y `onClose` como props.

---

## 8. Estilos — `react-native-normalize`

**Toda medida que dependa de tamaño de pantalla pasa por `normalize()`**. Esto incluye `fontSize`, `padding`, `margin`, `borderRadius`, `width`, `height`.

```ts
// styles/staff.styles.ts
import { StyleSheet } from "react-native";
import normalize from "react-native-normalize";

const theme = {
	colors: {
		primary: { 500: "#0ea5e9", 600: "#0284c7" },
		dark: { 50: "#f8fafc", 900: "#0f172a" },
		success: { 500: "#22c55e" },
		error: { 500: "#ef4444" },
		warning: { 500: "#f59e0b" },
	},
};

const styles = StyleSheet.create({
	container: { flex: 1, backgroundColor: theme.colors.dark[50] },
	title: {
		fontSize: normalize(18),
		fontWeight: "700",
		color: theme.colors.dark[900],
	},
});

export default styles;
```

### Convenciones de estilo

- Un archivo `<pantalla>.styles.ts` por cada pantalla grande, en `styles/`.
- Estilos compartidos pequeños viven en el componente que los usa.
- Paleta tipo "Tailwind" (scales `50, 100, 200, ..., 900`) por categoría (`primary`, `dark`, `success`, `warning`, `error`).
- Colores globales en `constants/Colors.ts`. Si se repiten en muchos archivos, se mueven ahí.
- Soporte de dark mode mediante `useColorScheme` + `useThemeColor`.
- Sombras con `shadowColor / shadowOffset / shadowOpacity / shadowRadius` + `elevation` para Android.
- `borderRadius` grandes (12, 16, 24) — estilo "card moderno".

---

## 9. Utils

Helpers **puros**, sin React, sin estado.

- `storageUtils.ts`: wrappers `setData / getData / removeData` sobre AsyncStorage. Siempre paso por acá, nunca llamo a AsyncStorage directo desde componentes.
- `formatter.ts`: `formatDate`, `formatDateShort`, `formatDateTime`, `formatTime`, formateo de números/moneda.
- `dateHelper.ts`: cálculos con fechas (diferencias, rangos).

Todo en español neutro (`es-ES`) para los formatos visibles al usuario.

---

## 10. Tipos TypeScript

- `strict: true` siempre.
- Tipos **del dominio** viven junto al servicio que los expone:
  `services/api/staff.ts` exporta `Staff`, `CreateStaffData`, `UpdateStaffData`.
- Tipos **transversales** (fechas, paginación, respuestas comunes) en `types/`.
- `RootState` y `AppDispatch` se exportan desde `store/index.ts`.
- `interface` para props y datos del backend, `type` para uniones y aliases.

---

## 11. Manejo de errores y estados de carga

- **Hooks** devuelven `{ loading, error, ... }`.
- **Pantallas** muestran skeletons (`components/common/<Pantalla>Skeleton.tsx`) durante `loading`.
- **Errores** se muestran con `Alert.alert` para acciones puntuales (delete, save) o con banner inline para errores de carga.
- **Sesión expirada**: el interceptor de Axios dispara `logout()` automáticamente, no hay que manejarlo en cada pantalla.
- `ErrorBoundary.tsx` envuelve el árbol principal para capturar errores no manejados.

---

## 12. Permisos nativos

Pantalla de explicación previa al request del SO. Ej: `CameraPermissionExplanation.tsx` se muestra ANTES de pedir permiso de cámara para mejorar la tasa de aceptación.

---

## 13. Convenciones generales

- **Idioma**: comentarios y mensajes al usuario en **español**, código (variables/funciones) en **inglés**.
- **Indentación**: tabs.
- **Imports**: agrupados — primero externos, luego `@/...`, luego relativos.
- **Path alias**: siempre `@/...` en vez de `../../../`.
- **Componentes**: `default export`.
- **Hooks y utils**: `named export`.
- **Naming**:
  - Componentes: `PascalCase.tsx`
  - Hooks: `useCamelCase.ts`
  - Estilos: `<pantalla>.styles.ts`
  - Servicios API: `<dominio>.ts` (lowercase)
- **Sin lógica en `app/`**: las pantallas orquestan, no implementan.
- **Sin AsyncStorage directo**: siempre via `storageUtils`.
- **Sin Axios directo**: siempre via `services/api`.

---

## 14. Build y deploy

- **EAS Build** con `eas.json` y tres canales: `development`, `preview`, `production`.
- Versionado en `app.json` + `package.json`.
- OTA updates con `expo-updates`.

---

## 15. Resumen mental rápido

> Pantalla → custom hook → `services/api/<dominio>` → `httpClient` → backend.
> Estado global mínimo en Redux (sólo sesión).
> Componentes presentacionales puros, organizados por dominio.
> Estilos por pantalla, todo medido con `normalize()`.
> Utils puros, sin React.
> TypeScript estricto, `@/` para todo, tabs para indentar.
