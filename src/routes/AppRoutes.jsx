import { lazy, Suspense } from "react";

import {
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import { ShieldAlert } from "lucide-react";

import Card from "../components/UI/Card";
import ListProgress from "../components/UI/ListProgress";

import useIncrementalList from "../hooks/useIncrementalList";

import { tripList } from "../services/pagedLists";

import { canAccessRoute } from "../services/capabilities";


// ==========================================
// CARREGAMENTO DAS PÁGINAS
// ==========================================

const Dashboard = lazy(() =>
  import("../pages/Dashboard/Dashboard")
);

const Viagens = lazy(() =>
  import("../pages/Viagens/Viagens")
);

const Cargas = lazy(() =>
  import("../pages/Cargas/Cargas")
);

const Monitoramento = lazy(() =>
  import("../pages/Monitoramento/Monitoramento")
);

const Etileno = lazy(() =>
  import("../pages/Etileno/Etileno")
);

const Alertas = lazy(() =>
  import("../pages/Alertas/Alertas")
);

const Historico = lazy(() =>
  import("../pages/Historico/Historico")
);

const ChicoSenseIA = lazy(() =>
  import("../pages/ChicoSenseIA/ChicoSenseIA")
);

const Configuracoes = lazy(() =>
  import("../pages/Configuracoes/Configuracoes")
);

const Frota = lazy(() =>
  import("../pages/Frota/Frota")
);

const Administracao = lazy(() =>
  import("../pages/Administracao/Administracao")
);


// ==========================================
// PÁGINAS QUE UTILIZAM A LISTA DE VIAGENS
// ==========================================

const TRIP_LIST_ROUTES = new Set([
  "/viagens",
  "/cargas",
  "/monitoramento",
  "/etileno",
  "/alertas",
  "/historico",
  "/configuracoes",
]);


// ==========================================
// ACESSO RESTRITO
// ==========================================

function AccessDenied() {

  return (
    <div>

      <h1 className="page-title">
        Acesso restrito
      </h1>

      <Card>

        <div
          role="alert"
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 16,
            padding: 16,
          }}
        >

          <ShieldAlert
            size={26}
            color="#d97706"
            style={{ flexShrink: 0 }}
          />

          <div>

            <strong>
              Você não possui permissão para
              acessar esta página.
            </strong>

            <p>
              Entre em contato com o administrador
              caso necessite de acesso a esta
              funcionalidade.
            </p>

          </div>

        </div>

      </Card>

    </div>
  );
}


// ==========================================
// PROTEÇÃO DE ROTAS
// ==========================================

function ProtectedPage({ user, path, children }) {

  if (!canAccessRoute(user, path)) {
    return <AccessDenied />;
  }

  return children;
}


// ==========================================
// PÁGINA NÃO ENCONTRADA
// ==========================================

function NotFound() {

  return (
    <div>

      <h1 className="page-title">
        Página não encontrada
      </h1>

      <Card>
        <p>
          A página solicitada não existe
          ou foi removida.
        </p>
      </Card>

    </div>
  );
}


// ==========================================
// ROTAS DA APLICAÇÃO
// ==========================================

export default function AppRoutes({
  user,
  profile,
}) {

  const location = useLocation();

  const list = useIncrementalList(
    user?.id,
    tripList
  );

  const trips = list.records;

  const loading =
    list.loading && !trips.length;

  const error = list.error;

  const reload = list.retry;


  const currentPath =
    location.pathname
      .replace(/\/+$/, "")
      .toLowerCase() || "/";


  const showTripProgress =
    TRIP_LIST_ROUTES.has(currentPath) &&
    canAccessRoute(user, currentPath);


  return (

    <>

      {/* PAGINAÇÃO APENAS NAS PÁGINAS NECESSÁRIAS */}

      {showTripProgress && (

        <ListProgress
          list={list}
          label="viagens"
        />

      )}


      <Suspense
        fallback={
          <p role="status">
            Carregando página…
          </p>
        }
      >

        <Routes>

          {/* ROTA INICIAL */}

          <Route
            path="/"
            element={
              <Navigate
                to="/dashboard"
                replace
              />
            }
          />


          {/* DASHBOARD */}

          <Route
            path="/dashboard"
            element={
              <Dashboard
                user={user}
                profile={profile}
                trips={trips}
                tripsLoading={loading}
                tripsError={error}
                onRetryTrips={reload}
                tripsList={list}
              />
            }
          />


          {/* VIAGENS */}

          <Route
            path="/viagens"
            element={
              <Viagens
                user={user}
                trips={trips}
                loading={loading}
                error={error}
                onRetry={reload}
              />
            }
          />


          {/* CARGAS */}

          <Route
            path="/cargas"
            element={
              <Cargas
                user={user}
                trips={trips}
                loading={loading}
                error={error}
                onRetry={reload}
              />
            }
          />


          {/* MONITORAMENTO */}

          <Route
            path="/monitoramento"
            element={
              <Monitoramento
                user={user}
                trips={trips}
                tripsLoading={loading}
                tripsError={error}
                onRetryTrips={reload}
              />
            }
          />


          {/* ETILENO */}

          <Route
            path="/etileno"
            element={
              <Etileno
                user={user}
                trips={trips}
              />
            }
          />


          {/* ALERTAS */}

          <Route
            path="/alertas"
            element={
              <Alertas
                user={user}
                trips={trips}
                tripsLoading={loading}
                tripsError={error}
                onRetryTrips={reload}
              />
            }
          />


          {/* HISTÓRICO */}

          <Route
            path="/historico"
            element={
              <Historico
                trips={trips}
                loading={loading}
                error={error}
                onRetry={reload}
              />
            }
          />


          {/* CHICOSENSE IA */}

          <Route
            path="/chicosense-ia"
            element={
              <ChicoSenseIA
                user={user}
              />
            }
          />


          {/* CONFIGURAÇÕES */}

          <Route
            path="/configuracoes"
            element={
              <Configuracoes
                user={user}
                profile={profile}
                trips={trips}
              />
            }
          />


          {/* FROTA */}

          <Route
            path="/frota"
            element={
              <ProtectedPage
                user={user}
                path="/frota"
              >
                <Frota user={user} />
              </ProtectedPage>
            }
          />


          {/* ADMINISTRAÇÃO */}

          <Route
            path="/administracao"
            element={
              <ProtectedPage
                user={user}
                path="/administracao"
              >
                <Administracao user={user} />
              </ProtectedPage>
            }
          />


          {/* PÁGINA NÃO ENCONTRADA */}

          <Route
            path="*"
            element={<NotFound />}
          />

        </Routes>

      </Suspense>

    </>

  );
}