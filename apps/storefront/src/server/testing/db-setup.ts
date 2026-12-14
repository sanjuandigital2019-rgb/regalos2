import { testDatabaseUrl } from "./db-global"

// La app usa DATABASE_URL: en los tests de base apunta a la base de prueba
process.env.DATABASE_URL = testDatabaseUrl()
