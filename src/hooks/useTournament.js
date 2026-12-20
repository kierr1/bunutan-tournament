import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabaseClient';

const POLL_MS = 30000; // safety net in case a realtime message is missed

export function useTournament() {
  const [teams, setTeams] = useState([]);
  const [matches, setMatches] = useState([]);
  const [flags, setFlags] = useState({ bunutan_locked: false, results_locked: false });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [t, m, f, d] = await Promise.all([
      supabase.from('teams').select('*').order('created_at'),
      supabase.from('matches').select('*'),
      supabase.from('tournament').select('*').eq('id', 1).maybeSingle(),
      // The database only returns draw numbers to the admin, or to everyone once the
      // bunutan is locked. For the public during the draw this is simply empty.
      supabase.from('draws').select('*'),
    ]);
    const err = t.error || m.error || f.error || d.error;
    if (err) {
      setError(err.message);
    } else {
      setError('');
      const numbers = Object.fromEntries(d.data.map((x) => [x.team_id, x.draw_number]));
      setTeams(t.data.map((team) => ({ ...team, draw_number: numbers[team.id] ?? null })));
      setMatches(m.data);
      if (f.data) setFlags(f.data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();

    // Live updates: any change to teams / matches / tournament re-fetches everything.
    const channel = supabase
      .channel('tournament-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'teams' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'draws' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tournament' }, load)
      .subscribe();

    const poll = setInterval(load, POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
      supabase.removeChannel(channel);
    };
  }, [load]);

  const derived = useMemo(() => {
    const byId = Object.fromEntries(teams.map((t) => [t.id, t]));
    const byCode = Object.fromEntries(matches.map((m) => [m.code, m]));
    const drawnCount = teams.filter((t) => t.has_drawn).length;
    const played = matches.filter((m) => m.winner_id).length;
    const sf1 = byCode['SF-1'];
    const sf2 = byCode['SF-2'];
    const winners =
      sf1?.winner_id && sf2?.winner_id ? [byId[sf1.winner_id], byId[sf2.winner_id]] : [];

    let status;
    if (flags.results_locked) {
      status = { key: 'final', label: 'Final results locked', detail: 'The tournament is complete.' };
    } else if (winners.length === 2) {
      status = {
        key: 'complete',
        label: 'Winners declared',
        detail: 'Both semifinals are done. Results are awaiting final lock by the admin.',
      };
    } else if (flags.bunutan_locked) {
      status = {
        key: 'bracket',
        label: 'Tournament in progress',
        detail: `${played} of ${matches.length || 5} matches recorded.`,
      };
    } else if (teams.length >= 7) {
      status = {
        key: 'drawing',
        label: 'Bunutan open',
        detail: `${drawnCount} of 7 teams have drawn a number.`,
      };
    } else {
      status = {
        key: 'registration',
        label: 'Registration',
        detail: `${teams.length} of 7 teams registered. The bunutan opens when all seven are in.`,
      };
    }

    return { byId, byCode, drawnCount, played, winners, status };
  }, [teams, matches, flags]);

  return { teams, matches, flags, loading, error, reload: load, ...derived };
}
