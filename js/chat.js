// What people can say to each other in an online room. Only the number travels, so nobody can send anything else.
// New ones go at the end of each list's shared numbering: rooms check the number against SAYINGS.
export const EMOTES=['👋','👍','😂','🔥','😎','😱','😡','🏆'];
export const PHRASES=['Hi!','Ready up!','One sec','Let\'s go!','Nice drift!','Good race!','Rematch?','My bad','Door to door?','Change course?'];
export const SAYINGS=[...EMOTES,...PHRASES],SAY_GAP=700; // ms between two from the same person
