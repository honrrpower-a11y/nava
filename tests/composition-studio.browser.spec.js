const { test, expect } = require('@playwright/test');

test('composition studio starts empty and exposes MIDI import before composition', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => window.showPage('composePage'));
  await expect(page.locator('#composePage')).toBeVisible();
  await expect(page.locator('.composition-brief-card')).toBeVisible();
  await expect(page.locator('.composition-score-card #compositionScoreCanvas')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'ورود فایل MIDI' })).toBeVisible();
  await page.getByRole('button', { name: 'شروع آهنگ‌سازی با NAVI' }).click();
  await expect(page.locator('.composition-score-card #compositionScoreCanvas')).toHaveCount(0);
  await expect(page.locator('.composition-status-live')).toContainText('هنوز ایده‌ای برای آهنگ‌سازی وارد نشده است');
  expect(pageErrors).toEqual([]);
});


test("composition studio creates a local mood-based composition without calling the NAVI chat service", async ({ page }) => {
  const pageErrors = [];
  let capturedRequest = null;
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.route('https://nava-music-api.honrrpower.workers.dev/navi-chat', async route => {
    capturedRequest = route.request().postDataJSON();
    await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({success:true,reply:'unexpected'})});
  });
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => window.showPage('composePage'));
  await page.locator('#studioBrief-compose').fill('یک قطعه شاد ایرانی در شور بساز.');
  await page.getByRole('button', { name: 'شروع آهنگ‌سازی با NAVI' }).click();
  const response = page.locator('.composition-navi-response');
  await expect(response).toContainText('دو برداشت مستقل از درخواست تو');
  await expect(response.locator('.composition-option-card')).toHaveCount(2);
  await expect(response.getByRole('button', { name: '▶ شنیدن برداشت 1' })).toBeVisible();
  await expect(response.getByRole('button', { name: 'انتخاب و اعمال این برداشت' }).first()).toBeVisible();
  expect(capturedRequest).toBeNull();
  expect(pageErrors).toEqual([]);
});
test('local composition proposal can be previewed, applied to the score, and edited', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => window.showPage('composePage'));
  await page.locator('#studioBrief-compose').fill('یک قطعه آرام و تأملی بساز.');
  await page.getByRole('button', { name: 'شروع آهنگ‌سازی با NAVI' }).click();

  const response = page.locator('.composition-navi-response');
  await expect(response).toContainText('دو برداشت مستقل از درخواست تو');
  await expect(response.locator('.composition-option-card')).toHaveCount(2);
  await page.evaluate(() => {
    class FakeAudioContext {
      constructor(){this.state='running';this.startedAt=performance.now();this.sampleRate=8000;this.destination={};window.__naviProposalAudioStarted=0;}
      get currentTime(){return (performance.now()-this.startedAt)/1000;}
      resume(){this.state='running';return Promise.resolve();}
      createOscillator(){return {frequency:{value:0,setValueAtTime(){}},connect(){},start(){window.__naviProposalAudioStarted++;},stop(){}};}
      createGain(){return {gain:{value:1,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
      createBiquadFilter(){return {type:'lowpass',frequency:{value:0,setValueAtTime(){}},Q:{value:0},connect(){}};}
      createDynamicsCompressor(){return {threshold:{value:0},knee:{value:0},ratio:{value:0},attack:{value:0},release:{value:0},connect(){}};}
      createConvolver(){return {buffer:null,connect(){}};}
      createBuffer(channels,length){const data=Array.from({length:channels},()=>new Float32Array(length));return {getChannelData(index){return data[index];}};}
    }
    window.AudioContext=FakeAudioContext;
  });
  await response.getByRole('button', { name: '▶ شنیدن برداشت 1' }).click();
  await expect.poll(() => page.evaluate(() => window.__naviProposalAudioStarted || 0)).toBeGreaterThan(0);
  await response.getByRole('button', { name: 'انتخاب و اعمال این برداشت' }).first().click();

  const editor = page.locator('.composition-score-card');
  await expect(editor.locator('.composition-track-item')).toHaveCount(3);
  await editor.locator('details').nth(0).locator('summary').click();
  await expect(editor.locator('[data-note-index]')).toHaveCount(60);
  await expect(editor.locator('.composition-score-meta')).toBeVisible();
  expect(pageErrors).toEqual([]);
});


test('empty composition request does not generate or send a canned sketch', async ({ page }) => {
  let capturedRequest = null;
  await page.route('https://nava-music-api.honrrpower.workers.dev/navi-chat', async route => {
    capturedRequest = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, reply: 'پیشنهاد متنی آزمایشی.' })
    });
  });
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => {
    localStorage.setItem('nava_navi_session', 'playwright-composition-session');
    localStorage.setItem('nava_navi_expiry', String(Date.now() + 600000));
    window.showPage('composePage');
  });
  await page.getByRole('button', { name: 'شروع آهنگ‌سازی با NAVI' }).click();
  await page.waitForTimeout(300);
  expect(capturedRequest).toBeNull();
  await expect(page.locator('.composition-status-live')).toContainText('هنوز ایده‌ای برای آهنگ‌سازی وارد نشده است');
  await expect(page.locator('.composition-score-card #compositionScoreCanvas')).toHaveCount(0);
});


test('Iranian quarter-tone notes survive playback data and MIDI/MusicXML export', async ({ page }) => {
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => window.showPage('composePage'));
  const result = await page.evaluate(() => {
    const core = window.NAVACompositionCore;
    const track = (id, role, midi, cents) => ({
      id, name: role, role, instrument: 'piano',
      notes: Array.from({ length: 4 }, (_, bar) => ({ midi, cents, bar, beat: 0, beats: 1, velocity: 80 }))
    });
    const piece = {
      title: 'Shur microtone test', bpm: 90, meter: '4/4', bars: 4,
      melody: Array.from({ length: 4 }, (_, bar) => ({ midi: 60, cents: 50, bar, beat: 0, beats: 1 })),
      chords: [],
      tracks: [
        track('lead', 'melody', 60, 50),
        track('bass', 'bass', 48, 0),
        track('harmony', 'harmony', 55, 0)
      ]
    };
    const midi = Array.from(core.midiBytes(piece));
    const xml = core.musicXml(piece);
    return {
      hasPitchBend: midi.some((value, index) => value === 0xE0 && midi[index + 1] === 0 && midi[index + 2] === 80),
      hasQuarterToneAlter: xml.includes('<alter>0.5</alter>'),
      hasQuarterToneAccidental: xml.includes('<accidental>quarter-sharp</accidental>')
    };
  });
  expect(result.hasPitchBend).toBeTruthy();
  expect(result.hasQuarterToneAlter).toBeTruthy();
  expect(result.hasQuarterToneAccidental).toBeTruthy();
});


test('Shur melody diagnostics measure modal notes, Koron degrees, motif, development and tonic cadence', async ({ page }) => {
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => window.showPage('composePage'));
  const result = await page.evaluate(() => {
    const notes = [];
    const pitches = [62,64,65,67,69,70,72,67];
    for (let bar = 0; bar < 16; bar++) {
      for (let beat = 0; beat < 4; beat++) {
        const midi = pitches[(bar * 4 + beat) % pitches.length];
        notes.push({ midi, cents: midi === 64 || midi === 69 ? -50 : 0, bar, beat, beats: .5 });
      }
    }
    notes[notes.length - 1] = { midi: 67, cents: 0, bar: 15, beat: 3, beats: .5 };
    return window.NAVACompositionCore.analyzeShur({ melody: notes });
  });
  expect(result.noteCount).toBe(64);
  expect(result.thirdKoronCount).toBeGreaterThan(0);
  expect(result.sixthKoronCount).toBeGreaterThan(0);
  expect(result.motifRepetitionFound).toBeTruthy();
  expect(result.finalCadenceOnTonic).toBeTruthy();
  expect(result.modalProfileCoverage).toBeGreaterThan(0.9);
});

test('Iranian Shur brief generates a local modal proposal with Koron notes and tonic cadence', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => window.showPage('composePage'));
  await page.locator('#studioBrief-compose').fill('یک قطعه موسیقی ایرانی در دستگاه شور بساز.');
  await page.getByRole('button', { name: 'شروع آهنگ‌سازی با NAVI' }).click();
  const response = page.locator('.composition-navi-response');
  await expect(response).toContainText('دو برداشت مستقل از درخواست تو');
  await expect(response.locator('.composition-option-card')).toHaveCount(2);
  await response.getByRole('button', { name: 'انتخاب و اعمال این برداشت' }).first().click();
  await expect(page.locator('.composition-score-card .composition-track-item')).toHaveCount(3);
  await expect(page.locator('.composition-shur-diagnostics')).toBeVisible();
  expect(pageErrors).toEqual([]);
});
test('Shur diagnostics detect repetitive rhythm and reward varied durations, rests and offbeat phrasing', async ({ page }) => {
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => window.showPage('composePage'));
  const result = await page.evaluate(() => {
    const pitches = [62,64,65,67,69,70,72,67];
    const repetitive = [];
    for (let bar = 0; bar < 16; bar++) {
      for (let beat = 0; beat < 4; beat++) {
        const midi = pitches[(bar * 4 + beat) % pitches.length];
        repetitive.push({ midi, cents: midi === 64 || midi === 69 ? -50 : 0, bar, beat, beats: 1 });
      }
    }
    const varied = [];
    const phrase = [
      [[0,1],[1.5,.5],[2,1.5]],
      [[0,.5],[.5,.5],[1.5,1],[3,.5]],
      [[0,.75],[1,1.5],[3,.5]],
      [[0,2],[2.5,.5],[3,1]]
    ];
    for (let bar = 0; bar < 16; bar++) {
      phrase[bar % 4].forEach(([beat, beats], index) => {
        const midi = pitches[(bar * 2 + index) % pitches.length];
        varied.push({ midi, cents: midi === 64 || midi === 69 ? -50 : 0, bar, beat, beats });
      });
    }
    varied[varied.length - 1] = { midi: 67, cents: 0, bar: 15, beat: 3, beats: 1 };
    return {
      repetitive: window.NAVACompositionCore.analyzeShur({ melody: repetitive }).rhythm,
      varied: window.NAVACompositionCore.analyzeShur({ melody: varied }).rhythm
    };
  });
  expect(result.repetitive.distinctDurations).toHaveLength(1);
  expect(result.repetitive.distinctBarPatterns).toBe(1);
  expect(result.repetitive.varietyScore).toBeLessThan(result.varied.varietyScore);
  expect(result.varied.distinctDurations.length).toBeGreaterThanOrEqual(3);
  expect(result.varied.internalRestCount).toBeGreaterThan(0);
  expect(result.varied.offbeatOnsets).toBeGreaterThan(0);
});
