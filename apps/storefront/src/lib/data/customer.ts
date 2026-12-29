"use server"

import { revalidatePath } from "next/cache"
import { redirect } from "next/navigation"

import { HttpTypes } from "@lib/store-types"
import { deleteCustomer } from "@server/account/delete"
import { addAddress, customerView, deleteAddress, updateAddress, updateProfile } from "@server/account/profile"
import {
  authenticateCustomer,
  changeCustomerPassword,
  registerCustomer,
  requestPasswordReset,
  resetPassword,
} from "@server/auth/accounts"
import { currentCustomer, signIn, signOut } from "@server/auth/current"
import { baseUrl } from "@server/checkout/mercadopago"
import { db } from "@server/db"
import { isAppError } from "@server/errors"
import { clientIp } from "@server/http/client-ip"
import { errorMessage } from "@server/http/errors"
import { adoptCart } from "@server/store/cart"
import { getCartId, removeCartId } from "./cookies"

export type CustomerAuthState = { state: "error"; error: string } | { state: "success" } | null

const refresh = () => revalidatePath("/", "layout")
const field = (formData: FormData, name: string) => String(formData.get(name) ?? "")

export const retrieveCustomer = async (): Promise<HttpTypes.StoreCustomer | null> => {
  const customer = await currentCustomer()
  return customer ? customerView(db(), customer) : null
}

/** Cambia nombre, apellido o telefono. Lanza el error con el mensaje para mostrar. */
export const updateCustomer = async (body: { first_name?: string; last_name?: string; phone?: string }) => {
  const customer = await currentCustomer()
  if (!customer) throw new Error("Tu sesión venció. Volvé a ingresar.")
  try {
    await updateProfile(db(), customer.id, body ?? {})
  } catch (e) {
    throw new Error(errorMessage(e, "No pudimos guardar los cambios."))
  }
  refresh()
}

/** Abre la sesion y le pasa el carrito de la visita a la cuenta. */
async function startSession(customer: { id: string; email: string }) {
  await signIn("customer", customer.id)
  await adoptCart(db(), await getCartId(), customer.id, customer.email)
  refresh()
}

export async function signup(_currentState: unknown, formData: FormData): Promise<CustomerAuthState> {
  try {
    const customer = await registerCustomer(
      db(),
      {
        email: field(formData, "email"),
        password: field(formData, "password"),
        firstName: field(formData, "first_name"),
        lastName: field(formData, "last_name"),
        phone: field(formData, "phone"),
      },
      await clientIp()
    )
    await startSession(customer)
    return { state: "success" }
  } catch (e) {
    return { state: "error", error: errorMessage(e, "No pudimos crear la cuenta. Probá de nuevo.") }
  }
}

export async function login(_currentState: unknown, formData: FormData): Promise<CustomerAuthState> {
  try {
    const customer = await authenticateCustomer(
      db(),
      field(formData, "email"),
      field(formData, "password"),
      await clientIp()
    )
    await startSession(customer)
    return { state: "success" }
  } catch (e) {
    return { state: "error", error: errorMessage(e, "No pudimos ingresar. Probá de nuevo.") }
  }
}

export async function signout(countryCode: string) {
  await signOut("customer")
  await removeCartId()
  refresh()
  redirect(`/${countryCode === "ar" ? "ar" : "ar"}/account`)
}

/** Borra la cuenta abierta, despues de comprobar que es quien dice ser. */
export async function deleteAccount(_state: unknown, formData: FormData): Promise<{ error: string | null }> {
  const customer = await currentCustomer()
  if (!customer) return { error: "Tu sesión venció. Volvé a ingresar." }
  try {
    if (customer.passwordHash) {
      await authenticateCustomer(db(), customer.email, field(formData, "password"), await clientIp())
    } else if (field(formData, "confirm").trim().toUpperCase() !== "ELIMINAR") {
      return { error: "Escribí ELIMINAR para confirmar." }
    }
    await deleteCustomer(db(), customer.id)
  } catch (e) {
    return {
      error:
        isAppError(e) && e.type === "unauthorized"
          ? "La contraseña no coincide."
          : errorMessage(e, "No pudimos eliminar la cuenta."),
    }
  }
  await signOut("customer")
  await removeCartId()
  refresh()
  redirect("/ar/eliminar-cuenta?listo=1")
}

/** Pide el mail para elegir otra contraseña. Siempre responde igual, exista o no la cuenta. */
export async function requestCustomerPasswordReset(
  _state: unknown,
  formData: FormData
): Promise<{ sent: boolean; error: string | null }> {
  try {
    await requestPasswordReset(
      db(),
      "customer",
      field(formData, "email"),
      await clientIp(),
      (token) => `${baseUrl()}/ar/nueva-clave?token=${encodeURIComponent(token)}`
    )
    return { sent: true, error: null }
  } catch (e) {
    return { sent: false, error: errorMessage(e, "No pudimos mandar el mail. Probá de nuevo en un rato.") }
  }
}

/** Elige la contraseña nueva con el link del mail. Cierra las demas sesiones. */
export async function resetCustomerPassword(
  _state: unknown,
  formData: FormData
): Promise<{ done: boolean; error: string | null }> {
  if (field(formData, "password") !== field(formData, "confirm")) {
    return { done: false, error: "Las contraseñas no coinciden." }
  }
  try {
    await resetPassword(db(), "customer", field(formData, "token"), field(formData, "password"))
    return { done: true, error: null }
  } catch (e) {
    return { done: false, error: errorMessage(e, "El link venció o ya se usó. Pedí uno nuevo.") }
  }
}

export async function changePassword(
  _state: unknown,
  formData: FormData
): Promise<{ success: boolean; error: string | null }> {
  const customer = await currentCustomer()
  if (!customer) return { success: false, error: "Tu sesión venció. Volvé a ingresar." }
  if (field(formData, "new_password") !== field(formData, "confirm_password")) {
    return { success: false, error: "Las contraseñas nuevas no coinciden." }
  }
  try {
    await changeCustomerPassword(db(), customer.id, field(formData, "old_password"), field(formData, "new_password"))
    // Cambiar la contraseña cierra todas las sesiones: se abre una nueva en este equipo
    await signIn("customer", customer.id)
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: errorMessage(e, "No pudimos cambiar la contraseña.") }
  }
}

const addressFields = (formData: FormData) => ({
  first_name: field(formData, "first_name"),
  last_name: field(formData, "last_name"),
  address_1: field(formData, "address_1"),
  address_2: field(formData, "address_2"),
  city: field(formData, "city"),
  postal_code: field(formData, "postal_code"),
  province: field(formData, "province"),
  phone: field(formData, "phone"),
})

export const addCustomerAddress = async (
  _currentState: Record<string, unknown>,
  formData: FormData
): Promise<{ success: boolean; error: string | null }> => {
  const customer = await currentCustomer()
  if (!customer) return { success: false, error: "Tu sesión venció. Volvé a ingresar." }
  try {
    await addAddress(db(), customer.id, addressFields(formData))
    refresh()
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: errorMessage(e, "No pudimos guardar la dirección.") }
  }
}

export const deleteCustomerAddress = async (addressId: string): Promise<void> => {
  const customer = await currentCustomer()
  if (!customer) return
  await deleteAddress(db(), customer.id, String(addressId))
  refresh()
}

export const updateCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<{ success: boolean; error: string | null }> => {
  const customer = await currentCustomer()
  if (!customer) return { success: false, error: "Tu sesión venció. Volvé a ingresar." }
  const addressId = String(currentState.addressId || formData.get("addressId") || "")
  if (!addressId) return { success: false, error: "Falta la dirección." }
  try {
    await updateAddress(db(), customer.id, addressId, addressFields(formData))
    refresh()
    return { success: true, error: null }
  } catch (e) {
    return { success: false, error: errorMessage(e, "No pudimos guardar la dirección.") }
  }
}
