// ==========================================
// CHICOSENSE — PERMISSÕES DE ACESSO
// ==========================================

export function capabilities(user) {

  const active = user?.ativo === true;

  const profile = user?.perfil;

  const admin = active && profile === "ADMIN";

  const gestor = active && profile === "GESTOR";

  const operador = active && profile === "OPERADOR";

  const consulta = active && profile === "CONSULTA";


  // ==========================================
  // VÍNCULOS EMPRESARIAIS
  // ==========================================

  const companies = Array.isArray(user?.empresas)
    ? user.empresas
    : [];

  const activeCompanies = companies.filter(
    (company) => company?.ativo === true
  );

  const carrier = active && activeCompanies.some(
    (company) => company.tipo === "TRANSPORTADORA"
  );


  // ==========================================
  // PERMISSÕES OPERACIONAIS
  // ==========================================

  const operate =
    admin || (carrier && (gestor || operador));

  const readFleet =
    admin || (carrier && (gestor || operador || consulta));

  const manageFleet =
    admin || (carrier && gestor);

  const configureEnvironment =
    admin || (carrier && gestor);


  // ==========================================
  // PERMISSÕES CONSOLIDADAS
  // ==========================================

  return {

    active,

    admin,
    gestor,
    operador,
    consulta,

    carrier,

    administer: admin,

    readFleet,
    manageFleet,

    operate,

    configureEnvironment,

    // Integrações administrativas.
    globalIntegration: admin,

    // Permissões atuais de leitura global.
    readGlobalIntegration: admin,

    // Gerenciamento e sincronização.
    manageGlobalIntegration: admin,

  };
}


// ==========================================
// PERMISSÕES DE NAVEGAÇÃO
// ==========================================

export function canAccessRoute(user, path) {

  const permissions = capabilities(user);

  if (!permissions.active) {
    return false;
  }

  switch (path) {

    case "/administracao":
      return permissions.administer;

    case "/frota":
      return permissions.readFleet;

    default:
      return (
        permissions.admin ||
        permissions.gestor ||
        permissions.operador ||
        permissions.consulta
      );

  }
}