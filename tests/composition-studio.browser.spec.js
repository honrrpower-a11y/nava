const { test, expect } = require('@playwright/test');

test('composition editor renders, edits notes, and exports valid MIDI and MusicXML', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.goto(process.env.PLAYWRIGHT_TEST_BASE_URL || 'http://127.0.0.1:4173');
  await page.locator('#navaGuestExplore').click();
  await page.evaluate(() => {
    if (typeof window.showPage !== 'function') throw new Error('showPage is unavailable');
    window.showPage('composePage');
  });

  await expect(page.locator('#composePage')).toBeVisible();
  await expect(page.locator('.composition-brief-card')).toBeVisible();
  await page.locator('#studioMeter-compose').fill('6/8');
  await page.locator('#studioTempo-compose').fill('108');
  await page.locator('#studioBrief-compose').fill('A short melodic idea for piano');
  await expect(page.locator('.composition-staff-preview')).toBeVisible();
  await page.getByRole('button', { name: 'شروع آهنگ‌سازی با NAVI' }).click();

  const editor = page.locator('.composition-score-card');
  await expect(editor.locator('#compositionScoreCanvas')).toBeVisible();
  await expect.poll(() => editor.locator('[data-note-index]').count()).toBeGreaterThan(8);
  await expect(editor.locator('#compositionStaffPageLabel')).toContainText('صفحه 1 از 4');
  await editor.getByRole('button', { name: 'صفحه بعد' }).click();
  await expect(editor.locator('#compositionStaffPageLabel')).toContainText('میزان‌های 5 تا 8');
  await editor.getByRole('button', { name: 'صفحه قبل' }).click();
  await editor.locator('details').nth(1).locator('summary').click();
  await editor.locator('details').nth(2).locator('summary').click();
  await expect(editor.getByText('میزان‌نما: 6/8')).toBeVisible();
  const openingRest = editor.locator('.composition-rest').filter({ hasText: 'ابتدای میزان' }).first().locator('select');
  const closingRest = editor.locator('.composition-rest').filter({ hasText: 'انتهای میزان' }).last().locator('select');
  await expect(openingRest).toBeVisible();
  await expect(closingRest).toBeVisible();
  const openingValue = await openingRest.inputValue();
  const openingAlternative = await openingRest.locator('option').evaluateAll((options, current) => options.map(o => o.value).find(v => v !== current), openingValue);
  if (openingAlternative) await openingRest.selectOption(openingAlternative);
  const closingValue = await closingRest.inputValue();
  const closingAlternative = await closingRest.locator('option').evaluateAll((options, current) => options.map(o => o.value).find(v => v !== current), closingValue);
  if (closingAlternative) await closingRest.selectOption(closingAlternative);

  await page.evaluate(() => {
    class FakeAudioContext {
      constructor(){this.state='running';this.startedAt=performance.now();this.sampleRate=8000;this.destination={};window.__compositionAudioStarted=0;} get currentTime(){return (performance.now()-this.startedAt)/1000;}
      resume(){this.state='running';return Promise.resolve();}
      createOscillator(){return {frequency:{value:0,setValueAtTime(){}},connect(){},start(){window.__compositionAudioStarted++;},stop(){}};}
      createGain(){return {gain:{value:1,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
      createBiquadFilter(){return {type:'lowpass',frequency:{value:0,setValueAtTime(){}},Q:{value:0},connect(){}};}
      createDynamicsCompressor(){return {threshold:{value:0},knee:{value:0},ratio:{value:0},attack:{value:0},release:{value:0},connect(){}};}
      createConvolver(){return {buffer:null,connect(){}};}
      createBuffer(channels,length){const data=Array.from({length:channels},()=>new Float32Array(length));return {getChannelData(index){return data[index];}};}
    }
    window.AudioContext=FakeAudioContext;
  });
  await editor.locator('#compositionPlay').click();
  await expect.poll(() => page.evaluate(() => window.__compositionAudioStarted || 0)).toBeGreaterThan(0);
  const firstBatchVoices = await page.evaluate(() => window.__compositionAudioStarted || 0);
  await page.waitForTimeout(650);
  await expect.poll(() => page.evaluate(() => window.__compositionAudioStarted || 0)).toBeGreaterThan(firstBatchVoices);
  const firstNote = editor.locator('[data-note-index="0"]');
  const before = await firstNote.inputValue();
  const after = String(Number(before) === 72 ? 71 : Number(before) + 1);
  await firstNote.selectOption(after);
  await expect(firstNote).toHaveValue(after);
  await page.evaluate(value => { window.__editedCompositionPitch = value; }, Number(after));

  const midiPromise = page.waitForEvent('download');
  await editor.locator('#compositionMidi').click();
  const midiDownload = await midiPromise;
  const midiPath = await midiDownload.path();
  const fs = require('node:fs');
  const midi = fs.readFileSync(midiPath);
  expect(midi.subarray(0, 4).toString()).toBe('MThd');
  expect(midi.readUInt32BE(4)).toBe(6);
  expect(midi.readUInt16BE(8)).toBe(1);
  const midiTrackCount = midi.readUInt16BE(10);
  expect(midiTrackCount).toBeGreaterThanOrEqual(3);
  expect(midi.readUInt16BE(12)).toBe(480);
  let trackOffset = 14, parsedTracks = 0;
  while (trackOffset < midi.length) {
    expect(midi.subarray(trackOffset, trackOffset + 4).toString()).toBe('MTrk');
    const trackLength = midi.readUInt32BE(trackOffset + 4);
    trackOffset += 8 + trackLength;
    parsedTracks++;
  }
  expect(parsedTracks).toBe(midiTrackCount);
  expect(trackOffset).toBe(midi.length);
  expect(midi.subarray(-4).equals(Buffer.from([0, 0xff, 0x2f, 0]))).toBeTruthy();

  const xmlPromise = page.waitForEvent('download');
  await editor.locator('#compositionMusicXml').click();
  const xmlDownload = await xmlPromise;
  const xmlPath = await xmlDownload.path();
  const xml = fs.readFileSync(xmlPath, 'utf8');
  const xmlCheck = await page.evaluate(source => {
    const doc = new DOMParser().parseFromString(source, 'application/xml');
    const root = doc.documentElement;
    return {
      parserError: !!doc.querySelector('parsererror'),
      root: root?.localName,
      version: root?.getAttribute('version'),
      measures: doc.querySelector('part')?.querySelectorAll('measure').length || 0,
      parts: doc.querySelectorAll('part').length,
      notes: doc.querySelectorAll('part > measure note pitch').length,
      rests: doc.querySelectorAll('part > measure note rest').length,
      beats: doc.querySelector('time > beats')?.textContent,
      beatType: doc.querySelector('time > beat-type')?.textContent,
      hasEditedPitch: [...doc.querySelectorAll('part > measure note pitch')].some(p => {
        const step = p.querySelector('step')?.textContent;
        const alter = Number(p.querySelector('alter')?.textContent || 0);
        const octave = Number(p.querySelector('octave')?.textContent);
        const midi = ({C:0,D:2,E:4,F:5,G:7,A:9,B:11})[step] + alter + (octave + 1) * 12;
        return midi === Number(window.__editedCompositionPitch);
      })
    };
  }, xml);
  expect(xmlCheck.parserError).toBeFalsy();
  expect(xmlCheck.root).toBe('score-partwise');
  expect(xmlCheck.version).toBe('3.1');
  expect(xmlCheck.measures).toBe(16);
  expect(xmlCheck.parts).toBe(3);
  expect(xmlCheck.notes).toBeGreaterThanOrEqual(8);
  expect(xmlCheck.rests).toBeGreaterThan(0);
  expect(xmlCheck.beats).toBe('6');
  expect(xmlCheck.beatType).toBe('8');
  expect(xmlCheck.hasEditedPitch).toBeTruthy();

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
  const rhythmByBar = [
    [[0,.5],[.75,.75],[2,.5],[3,.5]],
    [[0,.75],[1,.5],[2.5,.75],[3.25,.5]],
    [[0,.5],[.5,1],[1.75,.5],[2.5,.5]],
    [[0,1],[1,.5],[2,.5],[3,.5]]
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
  await editor.locator('details').nth(1).locator('summary').click();
  await expect(editor.getByRole('button', { name: 'شنیدن پیشنهاد NAVI' })).toBeVisible();
  await expect(editor.locator('.composition-track-item')).toHaveCount(3);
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
  await editor.locator('details').nth(2).locator('summary').click();
  await expect(editor.locator('.composition-track-item')).toHaveCount(4);
  await expect(editor.locator('[data-note-index]')).toHaveCount(64);
  await expect(editor.locator('.composition-score-meta')).toContainText('گام: G ماژور');
  await expect(editor.locator('.composition-score-meta')).toContainText('104 BPM');
  await expect(editor.locator('[data-note-index="0"]')).toHaveValue('67');
  const firstRest = editor.locator('[data-rest-index="0"]');
  await expect(firstRest).toBeVisible();
  await firstRest.selectOption('0.5');
  await expect(firstRest).toHaveValue('0.5');
  const firstRhythm = editor.locator('[data-duration-index="1"]');
  await expect(firstRhythm).toHaveValue('0.75');
  await firstRhythm.selectOption('1');
  await expect(firstRhythm).toHaveValue('1');
  await expect(firstRhythm.locator('option:checked')).toHaveText('سیاه');
  await editor.getByRole('button', { name: 'بازگردانی نسخهٔ قبلی' }).click();
  await expect(editor.locator('.composition-score-meta')).toContainText('گام: A مینور');
  await expect(editor.locator('.composition-score-meta')).toContainText('92 BPM');
  expect(pageErrors).toEqual([]);
});


test('empty key and tempo inputs remain unspecified instead of inheriting the generated sketch', async ({ page }) => {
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
  await expect.poll(() => capturedRequest !== null, { timeout: 7000 }).toBeTruthy();
  const contextStart = capturedRequest.message.lastIndexOf('\n{');
  expect(contextStart).toBeGreaterThan(-1);
  const projectContext = JSON.parse(capturedRequest.message.slice(contextStart + 1));
  expect(projectContext).toMatchObject({
    key: '',
    keySpecified: false,
    tempo: null,
    tempoSpecified: false,
    meter: '4/4'
  });
  expect(projectContext).not.toHaveProperty('draftKey');
  expect(projectContext).not.toHaveProperty('draftTempo');
});
