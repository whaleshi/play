import type { Role } from "./protocol";
export type Account = {
	id: string;
	name: string;
	roles: Role[];
	skills: { role: Role; skill: string }[];
	wins: number;
	losses: number;
};
export function ownsSkill(account: Account, role: Role, skill: string) {
	return account.skills.some((s) => s.role === role && s.skill === skill);
}
