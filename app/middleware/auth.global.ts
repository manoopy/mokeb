export default defineNuxtRouteMiddleware(async (to) => {
  const { user, loaded, refreshBootstrap } = useAppContext()

  if (!loaded.value) {
    try {
      await refreshBootstrap()
    } catch {
      // ignore
    }
  }

  if (to.path === '/login') {
    if (user.value) {
      return navigateTo('/')
    }
    return
  }

  if (!user.value) {
    return navigateTo('/login')
  }
})
