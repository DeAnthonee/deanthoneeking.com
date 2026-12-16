/* skins/transitions.js: the one transitions map. Which trick covers each scene change, per skin and per page.

   Each list has one entry per boundary between two scenes, in scene order:
     home       7 scenes, 6 boundaries: hero→games, games→workshop, workshop→projects, projects→system,
                                        system→contact, contact→end
     p-inplay   3 scenes, 2 boundaries: cover→anatomy, anatomy→story
     p-bowling  4 scenes, 3 boundaries: cover→anatomy, anatomy→raw, raw→story
   An entry is one of the tricks js/v5.js draws: dither, melt, ascii, shards, glitch, halftone, shapes, grid, torn;
   or null, for the plain round-three move with no cover.
   gridlines: draw the twelve hairlines that drop in on each landing (Neo-Swiss's grid).

   To try a mix of the two skins, change an entry here: both skins can use any trick. See DESIGN.md. */
window.TRANSITIONS = {
  'brutalism': {
    tx: {
      'home':      ['halftone', 'shards', null, 'ascii', 'melt', 'glitch'],
      'p-inplay':  [null, 'torn'],
      'p-bowling': [null, 'dither', 'torn'],
    },
    gridlines: false,
  },
  'neo-swiss': {
    tx: {
      'home':      ['shapes', 'shards', null, 'ascii', 'melt', 'glitch'],
      'p-inplay':  [null, 'grid'],
      'p-bowling': [null, 'dither', 'grid'],
    },
    gridlines: true,
  },
};
