import bcrypt from 'bcryptjs'
import { db } from '../lib/db'
import { adminUsers } from '../lib/schema'

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()
const password = process.env.ADMIN_PASSWORD
if (!email || !password || password.length < 12) {
  throw new Error('Set ADMIN_EMAIL and an ADMIN_PASSWORD of at least 12 characters before seeding the owner account.')
}
async function seed() {
  const ownerEmail = email as string
  const ownerPassword = password as string
  const passwordHash = await bcrypt.hash(ownerPassword, 12)
  db.insert(adminUsers).values({ email: ownerEmail, passwordHash }).onConflictDoUpdate({ target: adminUsers.email, set: { passwordHash } }).run()
  console.info(`Seeded owner account: ${ownerEmail}`)
}

seed().catch((error: unknown) => {
  console.error('Failed to seed owner account.', error)
  process.exitCode = 1
})
