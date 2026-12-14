import { listTeam } from "@server/admin/orders"
import { db } from "@server/db"
import { ActionForm } from "../../_components/action-form"
import { staffPage } from "../../_components/guard"
import { Badge, Card, Field, PageTitle } from "../../_components/ui"
import { inviteStaff, updateStaff } from "../../actions"

export default async function TeamPage() {
  const me = await staffPage()
  const team = await listTeam(db())
  return (
    <>
      <PageTitle title="Equipo" />
      <Card>
        <table className="adm-table">
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Email</th>
              <th>Rol</th>
              <th>Estado</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {team.map((t) => (
              <tr key={t.id}>
                <td>
                  {t.name || "—"}
                  {t.id === me.id && <span className="text-grey-50"> (vos)</span>}
                </td>
                <td>{t.email}</td>
                <td>{t.role === "admin" ? "Administrador" : "Guardián"}</td>
                <td>{t.isActive ? <Badge tone="green">Activo</Badge> : <Badge>Sin acceso</Badge>}</td>
                <td>
                  {t.id !== me.id && (
                    <div className="flex flex-wrap gap-2">
                      <ActionForm
                        action={updateStaff}
                        submit={t.role === "admin" ? "Pasar a Guardián" : "Hacer administrador"}
                        compact
                      >
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="role" value={t.role === "admin" ? "guardian" : "admin"} />
                      </ActionForm>
                      <ActionForm
                        action={updateStaff}
                        submit={t.isActive ? "Quitar acceso" : "Devolver acceso"}
                        compact
                        danger={t.isActive}
                        confirm={t.isActive ? `¿Quitarle el acceso a ${t.email}? Se cierran sus sesiones.` : undefined}
                      >
                        <input type="hidden" name="id" value={t.id} />
                        <input type="hidden" name="is_active" value={t.isActive ? "false" : "true"} />
                      </ActionForm>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Sumar a alguien">
        <ActionForm action={inviteStaff} submit="Agregar" resetOnOk className="grid items-end gap-3 small:grid-cols-2">
          <Field label="Nombre">
            <input name="name" required maxLength={80} className="adm-input" />
          </Field>
          <Field label="Email">
            <input name="email" type="email" required className="adm-input" />
          </Field>
          <Field label="Rol">
            <select name="role" className="adm-input">
              <option value="guardian">Guardián (solo Entregas)</option>
              <option value="admin">Administrador (todo el panel)</option>
            </select>
          </Field>
          <Field label="Contraseña inicial" hint="Al menos 10 caracteres. Después la puede cambiar.">
            <input
              name="password"
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
              className="adm-input"
            />
          </Field>
        </ActionForm>
      </Card>
    </>
  )
}
