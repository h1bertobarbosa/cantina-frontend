export const roleLabels = {
  operator: 'Operador',
  admin: 'Administrador',
  auditor: 'Auditor',
};

// O papel de auditor não é atribuído pela interface
export const assignableRoleOptions = ['operator', 'admin'].map((value) => ({
  value,
  label: roleLabels[value],
}));

// Só ajustam o que aparece na tela: a permissão é conferida pelo backend
export const canManageUsers = (user) => ['admin', 'auditor'].includes(user?.role);
export const canViewAudit = (user) => user?.role === 'auditor';
