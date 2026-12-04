import { UserX } from "lucide-react";
import { Card } from "@/components/ui/card";

export default function DeletedAccount() {
  return (
    <div className='mx-auto max-w-lg p-6'>
      <Card className='items-center gap-3 border-0 bg-white p-8 text-center shadow-lg'>
        <UserX className='h-10 w-10 text-gray-400' />
        <h1 className='text-xl font-bold text-gray-900'>
          This account was deleted
        </h1>
        <p className='text-sm text-gray-600'>
          Work and messages you shared with them are still in your own history.
        </p>
      </Card>
    </div>
  );
}
