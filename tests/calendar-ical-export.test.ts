import { describe, expect, it } from 'vitest';
import { renderIcsCalendar } from '../src/lib/calendar/ical-export';
import { validateExternalFeedUrl } from '../src/lib/calendar/feed-url';

describe('renderIcsCalendar', () => {
  it('renders valid RFC 5545 VCALENDAR with all-day, multi-day, timed, recurring, and excluded events', () => {
    const ics = renderIcsCalendar({
      calendarName: 'Fleck Family',
      timezone: 'America/Chicago',
      generatedAt: new Date('2026-04-01T12:00:00.000Z'),
      events: [
        {
          id: 'evt-allday',
          title: 'Beach trip, Phase 1; Pack\\Go',
          startDate: '2026-07-02',
          spanEndDate: '2026-07-05',
          endDate: null,
          startTime: null,
          endTime: null,
          allDay: true,
          recurrence: 'none',
          weekdays: [],
          location: 'Gulf Shores, AL',
          description: 'Bring sunscreen\nAnd towels',
          exceptions: []
        },
        {
          id: 'evt-biweekly',
          title: 'Recycling pickup',
          startDate: '2026-04-01',
          spanEndDate: null,
          endDate: '2026-12-31',
          startTime: '07:30',
          endTime: '08:00',
          allDay: false,
          recurrence: 'biweekly',
          weekdays: [3],
          location: null,
          description: null,
          exceptions: ['2026-04-15']
        },
        {
          id: 'evt-monthly',
          title: 'Budget check',
          startDate: '2026-01-31',
          spanEndDate: null,
          endDate: null,
          startTime: null,
          endTime: null,
          allDay: true,
          recurrence: 'monthly',
          weekdays: [],
          location: null,
          description: null,
          exceptions: []
        },
        {
          id: 'evt-yearly',
          title: 'Anniversary',
          startDate: '2024-02-29',
          spanEndDate: null,
          endDate: null,
          startTime: null,
          endTime: null,
          allDay: true,
          recurrence: 'yearly',
          weekdays: [],
          location: null,
          description: null,
          exceptions: []
        }
      ]
    });

    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
    expect(ics).toContain('X-WR-CALNAME:Fleck Family\r\n');
    expect(ics).toContain('X-WR-TIMEZONE:America/Chicago\r\n');
    // Multi-day all-day event uses exclusive DTEND (2026-07-05 -> 20260706)
    expect(ics).toContain('UID:evt-allday@fleck-home-hub\r\n');
    expect(ics).toContain('SUMMARY:Beach trip\\, Phase 1\\; Pack\\\\Go\r\n');
    expect(ics).toContain('DTSTART;VALUE=DATE:20260702\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20260706\r\n');
    expect(ics).toContain('DESCRIPTION:Bring sunscreen\\nAnd towels\r\n');
    // Biweekly timed event with RRULE and EXDATE
    expect(ics).toContain('DTSTART;TZID=America/Chicago:20260401T073000\r\n');
    expect(ics).toContain('DTEND;TZID=America/Chicago:20260401T080000\r\n');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=WE;UNTIL=20261231T235959\r\n');
    expect(ics).toContain('EXDATE;TZID=America/Chicago:20260415T073000\r\n');
    // Monthly and yearly RRULEs
    expect(ics).toContain('RRULE:FREQ=MONTHLY\r\n');
    expect(ics).toContain('RRULE:FREQ=YEARLY\r\n');
  });
});

describe('validateExternalFeedUrl', () => {
  it('accepts public https URLs and rejects private, loopback, link-local, and non-http schemes', () => {
    expect(validateExternalFeedUrl('https://calendar.example.org/school/feed.ics')).toBe('https://calendar.example.org/school/feed.ics');
    expect(validateExternalFeedUrl('webcal://calendar.example.org/sports.ics')).toBe('https://calendar.example.org/sports.ics');

    for (const bad of [
      '',
      'javascript:alert(1)',
      'file:///etc/passwd',
      'http://localhost/feed.ics',
      'https://127.0.0.1/feed.ics',
      'https://10.0.0.5/feed.ics',
      'https://192.168.1.10/feed.ics',
      'https://172.16.0.1/feed.ics',
      'https://169.254.169.254/latest/meta-data/',
      'https://100.64.0.1/tailscale.ics',
      'https://[::1]/feed.ics',
      'https://mybox.local/feed.ics'
    ]) {
      expect(() => validateExternalFeedUrl(bad), `expected ${bad} to throw`).toThrow();
    }
  });
});
