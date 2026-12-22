interface AdventureCardProps {
  title: string;
  description: string;
  createdAt: string;
  ownerId: string | null;
  userId: string;
}

export function AdventureCard({ title, createdAt, description, ownerId }: AdventureCardProps) {
  return (
    <div>
      <button> Редактировать</button>
      <button> Удалить</button>
      <p>{title}</p>
      <p>{description}</p>
      <p>{createdAt}</p>
      <p>{ownerId}</p>
    </div>
  );
}
