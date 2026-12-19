import { test, expect, type Page } from '@playwright/test'

// Duman testleri: her görünüm açılır, paneller tıklanır; sayfada hata ya da boş (çizilmemiş) tuval aranır.
// Dış ağ engellidir: JPL, NASA, Open-Meteo, CelesTrak… istekleri başarısız olur, uygulama bunu sessizce karşılamalı.

let errors: string[] = []

async function boot(page: Page, query = '', welcomed = true) {
  errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const text = m.text()
    // Engellenen dış istekler ve yazılımsal WebGL uyarıları beklenen gürültü
    if (/Failed to load resource|net::ERR_|GPU stall|WebGL|swiftshader/i.test(text)) return
    errors.push(`console: ${text}`)
  })
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort())
  if (welcomed) await page.addInitScript(() => localStorage.setItem('welcomed', '1'))
  await page.addInitScript(() => localStorage.setItem('lang', 'tr'))
  await page.goto('/' + query)
  await expect(page.locator('canvas').first()).toBeVisible()
}

/** Tuvalin gerçekten çizildiğini denetler: düz siyah bir görüntü PNG olarak çok küçük sıkışır */
async function expectDrawn(page: Page) {
  await page.waitForTimeout(1500)
  const png = await page.locator('canvas').first().screenshot()
  expect(png.length, 'tuval boş görünüyor').toBeGreaterThan(15_000)
}

const mode = (page: Page, name: string) => page.locator('.modes button', { hasText: name })

test.afterEach(() => {
  expect(errors, errors.join('\n')).toEqual([])
})

test('Güneş Sistemi açılır ve çizilir', async ({ page }) => {
  await boot(page)
  await expect(mode(page, 'Güneş Sistemi')).toHaveClass(/on/)
  await expectDrawn(page)
})

for (const [name, label] of [
  ['Yıldızlar', 'Yıldızlar'],
  ['Galaksi', 'Galaksi'],
  ['Kozmos', 'Kozmos'],
] as const) {
  test(`${name} görünümü açılır ve çizilir`, async ({ page }) => {
    await boot(page)
    await mode(page, name).click()
    await expect(page.locator(`nav.panel.bodies[aria-label="${label}"]`)).toBeVisible()
    await expectDrawn(page)
  })
}

test('Gökyüzü: Bu gece listesi ve Takvim', async ({ page }) => {
  await boot(page)
  await mode(page, 'Gökyüzü').click()
  await expect(page.locator('.sky-panel')).toBeVisible()
  await expect(page.locator('.sky-tabs [role=tab][aria-selected=true]')).toHaveText('Bu gece')
  await expect(page.locator('.tonight-row').first()).toBeVisible()
  await expectDrawn(page)

  await page.locator('.sky-tabs [role=tab]', { hasText: 'Takvim' }).click()
  // Takvim'in kendi alt sekmeleri: her biri hatasız açılmalı
  const sub = (name: string) => page.locator('.sky-panel [role=tab]', { hasText: name }).last()
  for (const name of ['Gezegenler', 'Meteorlar', 'Tutulmalar', 'Kuyruklu', 'Değişen', 'Asteroit']) {
    await sub(name).click()
    await expect(sub(name)).toHaveAttribute('aria-selected', 'true')
  }
  await sub('Değişen').click()
  await expect(page.locator('.var-star')).toHaveCount(4)

  for (const tab of ['Şimdi', 'Uydular', 'Bul', 'Günlük']) {
    await page.locator('.sky-tabs [role=tab]', { hasText: tab }).click()
    await expect(page.locator('.sky-tabs [role=tab][aria-selected=true]')).toHaveText(tab)
  }
})

test('Gökyüzü: teleskop görünümü', async ({ page }) => {
  await boot(page, '?v=sky')
  await page.locator('.toolbar button', { hasText: 'Teleskop' }).click()
  const bar = page.locator('.scope-bar')
  await expect(bar).toBeVisible()
  await expect(page.locator('.scope-mask')).toBeVisible()
  await bar.locator('select').first().selectOption('refr70')
  await expect(bar.locator('.scope-stats')).toBeVisible()
  await bar.locator('.close').click()
  await expect(bar).toBeHidden()
})

test('Hohmann transferi paneli', async ({ page }) => {
  await boot(page)
  await page.locator('.toolbar button', { hasText: 'Yolculuk' }).click()
  const panel = page.locator('.hohmann')
  await expect(panel).toContainText('Fırlatma')
  await expect(panel).toContainText('Varış')
})

test('Işık hızında yolculuk: saat ilerler', async ({ page }) => {
  await boot(page)
  await page.locator('.toolbar button', { hasText: 'Işık hızı' }).click()
  const clock = page.locator('.lt-clock')
  await expect(clock).toBeVisible()
  const first = await clock.textContent()
  await expect(clock).not.toHaveText(first ?? '', { timeout: 10_000 })
})

test('Boyut karşılaştırma', async ({ page }) => {
  await boot(page)
  await page.locator('.toolbar button', { hasText: 'Boyutlar' }).click()
  await expect(page.locator('.panel.sc')).toBeVisible()
})

test('Mars paneli: ağ yokken gezgin fotoğrafları sessizce başarısız olur', async ({ page }) => {
  await boot(page, '?o=mars')
  await expect(page.locator('aside.panel.info')).toContainText('Mars')
  await expect(page.locator('.rovers')).toContainText('Fotoğraflar alınamadı')
})

test('Tur başlar', async ({ page }) => {
  await boot(page, '?tour=edge')
  await expect(page.locator('.tour-player')).toBeVisible()
})

test('İlk açılışta karşılama, ? ile yeniden açılır', async ({ page }) => {
  await boot(page, '', false)
  const card = page.locator('.welcome-card')
  await expect(card).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(card).toBeHidden()
  await page.getByRole('button', { name: 'Yardım' }).click()
  await expect(card).toBeVisible()
})
