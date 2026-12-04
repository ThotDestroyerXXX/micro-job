import Image from "next/image";
import ForgotPasswordForm from "../sections/forgot-password-form";

export default function ForgotPasswordView() {
  return (
    <div className='justify-center items-center flex min-h-screen p-4'>
      <Image
        src={"/images/auth-image.jpg"}
        alt=''
        width={1920}
        height={1272}
        sizes='100vw'
        quality={60}
        preload
        className='w-full min-h-screen h-full object-cover fixed top-0 left-0 -z-10 brightness-75'
      />
      <ForgotPasswordForm />
    </div>
  );
}
