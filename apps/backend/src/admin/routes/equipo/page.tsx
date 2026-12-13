import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Users } from "@medusajs/icons"
import { Container, Heading, Select, StatusBadge, Table, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { errorMessage, sdk } from "../../lib/sdk"

type Role = "admin" | "guardian"

type TeamUser = {
  id: string
  email: string
  first_name: string | null
  last_name: string | null
  role: Role
  role_label: string
  is_me: boolean
}

const ROLE_HELP: Record<Role, string> = {
  admin: "Ve y hace todo: productos, precios, stock, clientes, pedidos y configuración.",
  guardian: "Solo usa Entregas: toma pedidos, los prepara, los despacha y reporta problemas.",
}

const EquipoPage = () => {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ["team"],
    queryFn: () => sdk.client.fetch<{ users: TeamUser[] }>("/admin/team"),
  })
  const users = data?.users ?? []

  const setRole = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      sdk.client.fetch(`/admin/team/${id}`, { method: "POST", body: { role } }),
    onSuccess: () => {
      toast.success("Rol actualizado")
      queryClient.invalidateQueries({ queryKey: ["team"] })
    },
    onError: (e) => toast.error(errorMessage(e)),
  })

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h1">Equipo</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Quién usa el panel y qué puede hacer. Para sumar a alguien, invitalo desde Configuración → Usuarios y
          después elegí su rol acá.
        </Text>
      </div>
      <div className="grid gap-2 px-6 py-4 small:grid-cols-2">
        {(Object.keys(ROLE_HELP) as Role[]).map((role) => (
          <Text key={role} size="small" className="text-ui-fg-subtle">
            <span className="font-medium text-ui-fg-base">{role === "admin" ? "Administrador" : "Guardián"}:</span>{" "}
            {ROLE_HELP[role]}
          </Text>
        ))}
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Nombre</Table.HeaderCell>
            <Table.HeaderCell>Email</Table.HeaderCell>
            <Table.HeaderCell>Rol</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {users.map((user) => (
            <Table.Row key={user.id}>
              <Table.Cell className="font-medium">
                {[user.first_name, user.last_name].filter(Boolean).join(" ") || "—"}
                {user.is_me && (
                  <StatusBadge color="blue" className="ml-2">
                    Vos
                  </StatusBadge>
                )}
              </Table.Cell>
              <Table.Cell>{user.email}</Table.Cell>
              <Table.Cell className="w-[220px]">
                <Select
                  size="small"
                  value={user.role}
                  disabled={user.is_me || setRole.isPending}
                  onValueChange={(role) => setRole.mutate({ id: user.id, role: role as Role })}
                >
                  <Select.Trigger aria-label={`Rol de ${user.email}`}>
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="admin">Administrador</Select.Item>
                    <Select.Item value="guardian">Guardián</Select.Item>
                  </Select.Content>
                </Select>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      {(isLoading || error) && (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            {isLoading ? "Cargando…" : "Solo un administrador puede ver el equipo."}
          </Text>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Equipo",
  icon: Users,
})

export default EquipoPage
