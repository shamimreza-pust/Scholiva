import { useNavigate } from "react-router-dom";
import { GraduationCap, User as UserIcon } from "lucide-react";
import FollowButton from "./FollowButton";

export default function PeopleCard({ person, showFollow = true }) {
  const navigate = useNavigate();
  const RoleIcon = person.role === "teacher" ? GraduationCap : UserIcon;

  return (
    <div
      onClick={() => navigate(`/user/${person._id}`)}
      className="flex items-center gap-3 p-3 rounded-2xl hover:bg-slate-50 transition-colors cursor-pointer group"
    >
      <div className="w-11 h-11 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 font-black overflow-hidden shrink-0">
        {person.profilePicture ? (
          <img src={person.profilePicture} alt="" className="w-full h-full object-cover" />
        ) : (
          <RoleIcon className="w-5 h-5" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-bold text-slate-900 text-sm truncate group-hover:text-indigo-600">
          {person.name}
        </p>
        <p className="text-[11px] text-slate-400 font-semibold capitalize truncate">
          {person.role}
          {person.bio ? ` · ${person.bio}` : ""}
        </p>
      </div>
      {showFollow && (
        <FollowButton userId={person._id} initialFollowing={Boolean(person.isFollowing)} />
      )}
    </div>
  );
}
