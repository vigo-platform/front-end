import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')

for (const flag of ['VITE_COACH_FINANCE_ENABLED', 'VITE_DYNAMIC_PROGRAM_ENABLED']) {
  test(`${flag} defaults to enabled and is forwarded to the Vite build from Docker, Compose and GitHub Actions`, () => {
    const dockerfile = read('Dockerfile')
    const builder = dockerfile.split(/^FROM .* AS runtime$/m)[0]
    const declaration = `ARG ${flag}="true"\nENV ${flag}=\${${flag}}`
    assert.ok(builder.includes(declaration), `${flag} must be declared in the builder`)
    assert.ok(builder.indexOf(declaration) < builder.indexOf('RUN npm run build'), `${flag} must be set before Vite builds`)
    assert.ok(read('compose.yml').includes(`${flag}: \${${flag}:-true}`))
    assert.ok(read('.env.example').includes(`${flag}=true`))
    const workflow = read('.github/workflows/docker-build-push.yml')
    assert.ok(workflow.includes(`${flag}: \${{ vars.${flag} || 'true' }}`))
    assert.ok(workflow.includes(`${flag}=\${{ env.${flag} }}`))
  })
}
