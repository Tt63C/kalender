import journal from './meta/_journal.json';
import m0000 from './0000_init.sql';
import m0001 from './0001_phase1.sql';
import m0002 from './0002_events_fts.sql';
import m0003 from './0003_phase2.sql';
import m0004 from './0004_search_fts.sql';

  export default {
    journal,
    migrations: {
      m0000,
m0001,
m0002,
m0003,
m0004
    }
  }
  