// RuoYi keeps the token under "Admin-Token"; the project stores it in localStorage.
const KEY = 'Admin-Token'

export const getToken = () => localStorage.getItem(KEY)
export const setToken = (token: string) => localStorage.setItem(KEY, token)
export const removeToken = () => localStorage.removeItem(KEY)
