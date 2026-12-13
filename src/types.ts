/** One spoken word with its timing in seconds, as returned by most speech-to-text services. */
export type Word = {
  text: string;
  start: number;
  end: number;
};

/** A time range in seconds (`from` inclusive, `to` exclusive). */
export type Range = {
  from: number;
  to: number;
};

/** One caption line made of one or more words. */
export type Caption = {
  text: string;
  start: number;
  end: number;
  words: Word[];
};
