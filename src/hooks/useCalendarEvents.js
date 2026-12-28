import { useState, useEffect } from 'react';
import { format, addDays, subDays } from 'date-fns';

const CALENDAR_ID = import.meta.env.VITE_GOOGLE_CALENDAR_ID;
const API_KEY = import.meta.env.VITE_GOOGLE_API_KEY;
const CLUB_TIME_ZONE = 'America/Chicago';

// "2026-09-18T13:00:00-05:00" -> "1:00PM". The API already returns club-local time.
const formatTime = (dateTime) => {
    const [hours, minutes] = dateTime.slice(11, 16).split(':').map(Number);
    return `${hours % 12 || 12}:${String(minutes).padStart(2, '0')}${hours < 12 ? 'AM' : 'PM'}`;
};

// An all-day event can span several days and its end date is exclusive
const toDayEntries = (item) => {
    const base = { title: item.summary, location: item.location };

    if (item.start.dateTime) {
        return [{
            ...base,
            id: item.id,
            date: item.start.dateTime.slice(0, 10),
            time: `${formatTime(item.start.dateTime)}-${formatTime(item.end.dateTime)}`,
        }];
    }

    const entries = [];
    for (let day = item.start.date; day < item.end.date; day = format(addDays(new Date(`${day}T00:00`), 1), 'yyyy-MM-dd')) {
        entries.push({ ...base, id: `${item.id}-${day}`, date: day, time: 'ALL DAY' });
    }
    return entries;
};

const useCalendarEvents = (weekStart) => {
    const [result, setResult] = useState({ week: null, events: [], error: '' });
    const week = format(weekStart, 'yyyy-MM-dd');

    useEffect(() => {
        if (!CALENDAR_ID || !API_KEY) return;

        const controller = new AbortController();
        const firstDay = new Date(`${week}T00:00`);
        // Padded by a day so viewers in other time zones don't lose edge events
        const params = new URLSearchParams({
            key: API_KEY,
            timeMin: subDays(firstDay, 1).toISOString(),
            timeMax: addDays(firstDay, 8).toISOString(),
            timeZone: CLUB_TIME_ZONE,
            singleEvents: 'true',
            orderBy: 'startTime',
            maxResults: '100',
        });

        fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CALENDAR_ID)}/events?${params}`,
            { signal: controller.signal })
            .then((res) => {
                if (!res.ok) throw new Error(`Calendar request failed: ${res.status}`);
                return res.json();
            })
            .then((data) => setResult({ week, events: data.items.flatMap(toDayEntries), error: '' }))
            .catch((err) => {
                if (err.name === 'AbortError') return;
                console.error(err);
                setResult({ week, events: [], error: "Couldn't load events. Please try again later." });
            });

        return () => controller.abort();
    }, [week]);

    if (!CALENDAR_ID || !API_KEY) return { events: [], error: 'The calendar is not set up yet.' };

    // Ignore results left over from the previously viewed week
    return result.week === week ? result : { events: [], error: '' };
};

export default useCalendarEvents;
