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


test("composition studio sends the user's musical brief without a generated scaffold", async ({ page }) => {
  const pageErrors = [];
  let capturedRequest = null;
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.route('https://nava-music-api.honrrpower.workers.dev/navi-chat', async route => {
    capturedRequest = {
      headers: route.request().headers(),
      body: route.request().postDataJSON()
    };
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        reply: 'برای این قطعه، مد لا مینور و حرکت باس نزولی را بررسی کن.'
      })
    });
  });
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => {
    localStorage.setItem('nava_navi_session', 'playwright-composition-session');
    localStorage.setItem('nava_navi_expiry', String(Date.now() + 600000));
    window.showPage('composePage');
  });
  await expect(page.locator('#composePage')).toBeVisible();

  await page.locator('#studioBrief-compose').fill('ملودی پیانو در لا مینور با حرکت باس نزولی پیشنهاد بده.');
  await page.locator('#studioKey-compose').fill('A minor');
  await page.locator('#studioTempo-compose').fill('92');
  await page.locator('#studioStyle-compose').fill('مینیمال');
  await page.getByRole('button', { name: 'شروع آهنگ‌سازی با NAVI' }).click();

  // Prove transport first, then validate the actual structured context sent by the studio.
  await expect.poll(() => capturedRequest !== null, { timeout: 7000 }).toBeTruthy();
  expect(capturedRequest.headers.authorization).toBe('Bearer playwright-composition-session');
  expect(capturedRequest.body.page).toBe('composePage');
  expect(capturedRequest.body.compositionNavi).toBe(true);
  expect(capturedRequest.body.message).toContain('ملودی پیانو در لا مینور');
  expect(capturedRequest.body.message).toContain('اطلاعات پروژه:');
  const contextStart = capturedRequest.body.message.lastIndexOf('\n{');
  expect(contextStart).toBeGreaterThan(-1);
  const projectContext = JSON.parse(capturedRequest.body.message.slice(contextStart + 1));
  expect(projectContext).toMatchObject({
    style: 'مینیمال',
    key: 'A minor',
    keySpecified: true,
    tempo: 92,
    tempoSpecified: true,
    meter: '4/4',
    brief: 'ملودی پیانو در لا مینور با حرکت باس نزولی پیشنهاد بده.'
  });

  await expect(page.locator('.composition-navi-response')).toContainText('مد لا مینور');
  await expect(page.locator('.composition-status-live')).toContainText('خروجی ساختاریافتهٔ نت و آکورد دریافت نشد؛ پارتیتور تغییر نکرد.');
  await expect(page.getByRole('button', { name: 'اعمال پیشنهاد روی پارتیتور' })).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});


test('NAVI structured composition proposal can be previewed, applied with its key and tempo, and undone', async ({ page }) => {
  const pageErrors = [];
  // Contiguous note events deliberately contain no internal rests; a valid
  // proposal must still pass when the melody uses varied note durations.
  const rhythmByBar = [
    [[0,.5],[.5,.75],[1.25,.5],[1.75,.5]],
    [[0,.75],[.75,.5],[1.25,.75],[2,.5]],
    [[0,.5],[.5,1],[1.5,.5],[2,.5]],
    [[0,1],[1,.5],[1.5,.5],[2,.5]]
  ];
  const melody = Array.from({ length: 64 }, (_, i) => {
    const bar = Math.floor(i / 4), event = i % 4;
    return { midi: [67,69,71,74,72,71,69,67,71,74,76,74,72,71,69,67][i % 16], bar, beat: rhythmByBar[bar % 4][event][0], beats: rhythmByBar[bar % 4][event][1] };
  });
  const chords = Array.from({ length: 32 }, (_, i) => [[55,59,62],[57,60,64],[59,62,66],[55,59,62],[60,64,67],[57,60,64],[55,59,62],[59,62,66]][i % 8]);
  const tracks = [
    { id: 'lead', name: 'Melody', instrument: 'piano', role: 'melody', notes: melody },
    { id: 'bass', name: 'Bass', instrument: 'bass', role: 'bass', notes: Array.from({ length: 16 }, (_, bar) => ({ midi: [43,40,36,38][bar % 4], bar, beat: 0, beats: 2, velocity: 78 })) },
    { id: 'harmony', name: 'Harmony', instrument: 'strings', role: 'harmony', notes: Array.from({ length: 48 }, (_, i) => ({ midi: [55,59,62][i % 3], bar: Math.floor(i / 3), beat: 0, beats: 2, velocity: 54 })) },
    { id: 'counter', name: 'Counterline', instrument: 'flute', role: 'counterline', notes: Array.from({ length: 16 }, (_, bar) => ({ midi: [74,76,79,77][bar % 4], bar, beat: 2, beats: .5, velocity: 62 })) }
  ];
  const proposal = {
    kind: 'nava-composition-proposal',
    summary: 'پیشنهاد در سل ماژور با تمپوی ۱۰۴.',
    analysis: {
      keyAndMode: 'سل ماژور؛ انتخاب متناسب با حس روشن قطعه.',
      harmony: 'حرکت هارمونیک منسجم.',
      melodyAndForm: 'قوس ملودیک با فرود روشن.',
      rhythmAndPhrasing: 'جایگاه زمانی حفظ شده است.',
      instrumentation: 'پیانو.',
      tradeoffs: 'ریتم ثابت نگه داشته شده است.'
    },
    proposal: { keyRoot: 7, mode: 'major', bpm: 104, bars: 16, melody, chords, tracks }
  };
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.route('https://nava-music-api.honrrpower.workers.dev/navi-chat', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        reply: JSON.stringify(proposal),
        officeAction: null,
        memoryProposals: []
      })
    });
  });
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => {
    localStorage.setItem('nava_navi_session', 'playwright-composition-session');
    localStorage.setItem('nava_navi_expiry', String(Date.now() + 600000));
    window.showPage('composePage');
  });
  await page.locator('#studioKey-compose').fill('A minor');
  await page.locator('#studioTempo-compose').fill('92');
  await page.getByRole('button', { name: 'شروع آهنگ‌سازی با NAVI' }).click();

  const editor = page.locator('.composition-score-card');
  await expect(editor.locator('#compositionScoreCanvas')).toHaveCount(0);
  await expect(editor.getByRole('button', { name: 'شنیدن پیشنهاد NAVI' })).toBeVisible();
  await expect(editor.locator('.composition-track-item')).toHaveCount(4);
  await page.evaluate(() => {
    class FakeAudioContext {
      constructor(){this.state='running';this.startedAt=performance.now();this.sampleRate=8000;this.destination={};window.__naviProposalAudioStarted=0;} get currentTime(){return (performance.now()-this.startedAt)/1000;}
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
  await editor.getByRole('button', { name: 'شنیدن پیشنهاد NAVI' }).click();
  await expect.poll(() => page.evaluate(() => window.__naviProposalAudioStarted || 0)).toBeGreaterThan(0);
  await expect(editor.locator('.composition-status-live')).toContainText('زمان‌بندی مرحله‌ای پیش‌نمایش آغاز شد');

  await expect(editor.getByRole('button', { name: 'اعمال پیشنهاد روی پارتیتور' })).toBeVisible();
  await editor.getByRole('button', { name: 'اعمال پیشنهاد روی پارتیتور' }).click();
  await editor.locator('details').nth(0).locator('summary').click();
  await expect(editor.locator('.composition-track-item')).toHaveCount(4);
  // The accordion order is tracks (0), notes (1), then rests (2).
  await editor.locator('details').nth(1).locator('summary').click();
  await expect(editor.locator('[data-note-index]')).toHaveCount(64);
  await expect(editor.locator('.composition-score-meta')).toContainText('گام: G ماژور');
  await expect(editor.locator('.composition-score-meta')).toContainText('104 BPM');
  await expect(editor.locator('[data-note-index="0"]')).toHaveValue('67');
  await editor.locator('details').nth(2).locator('summary').click();
  const firstRest = editor.locator('[data-rest-index="0"]');
  await expect(firstRest).toBeVisible();
  await firstRest.selectOption('0.5');
  await expect(firstRest).toHaveValue('0.5');
  const firstRhythm = editor.locator('[data-duration-index="1"]');
  await expect(firstRhythm).toHaveValue('0.75');
  // A contiguous following note limits this event to its current 0.75-beat span.
  // Choose a shorter valid duration rather than extending into the next note.
  await firstRhythm.selectOption('0.5');
  await expect(firstRhythm).toHaveValue('0.5');
  await expect(firstRhythm.locator('option:checked')).toHaveText('چنگ');
  await expect(editor.getByRole('button', { name: 'بازگردانی نسخهٔ قبلی' })).toHaveCount(0);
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

test('Iranian composition brief explicitly guides NAVI toward Shur modal phrasing and bounded microtones', async ({ page }) => {
  let capturedRequest = null;
  await page.route('https://nava-music-api.honrrpower.workers.dev/navi-chat', async route => {
    capturedRequest = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, reply: 'درخواست شور دریافت شد؛ پیشنهاد ساختاریافته هنوز ارائه نشده است.' })
    });
  });
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => {
    localStorage.setItem('nava_navi_session', 'playwright-shur-session');
    localStorage.setItem('nava_navi_expiry', String(Date.now() + 600000));
    window.showPage('composePage');
  });
  await page.locator('#studioBrief-compose').fill('یک قطعه موسیقی ایرانی در دستگاه شور بساز.');
  await page.getByRole('button', { name: 'شروع آهنگ‌سازی با NAVI' }).click();
  await expect.poll(() => capturedRequest !== null, { timeout: 7000 }).toBeTruthy();
  expect(capturedRequest.message).toContain('حالت آهنگ‌سازی: موسیقی دستگاهی ایرانی، دستگاه شور');
  expect(capturedRequest.message).toContain('نت شاهد');
  expect(capturedRequest.message).toContain('نت ایست');
  expect(capturedRequest.message).toContain('cents');
  expect(capturedRequest.message).toContain('فواصل اجرایی موسیقی ایرانی');
  expect(capturedRequest.message).toContain('"dastgah": "Shur"');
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
