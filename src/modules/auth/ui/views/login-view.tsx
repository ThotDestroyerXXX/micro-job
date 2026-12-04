import Image from "next/image";
import LoginForm from "../sections/login-form";

export default function LoginView() {
  return (
    <div className='justify-center items-center h-screen flex p-4'>
      <Image
        src={"/images/auth-image.jpg"}
        alt=''
        width={1920}
        height={1272}
        // Covers the whole screen and is the first thing to appear
        sizes='100vw'
        // Lower quality is invisible on a darkened backdrop
        quality={60}
        preload
        className='w-full h-screen object-cover absolute top-0 left-0 -z-10 brightness-75'
      />
      <LoginForm />
    </div>
  );
}
