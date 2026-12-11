export type Id<T extends string> = string & {readonly __table?:T};
