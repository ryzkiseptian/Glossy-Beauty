export function getPostLoginPath(user) {
  return user?.role === 'admin' ? '/admin/dashboard' : '/'
}
