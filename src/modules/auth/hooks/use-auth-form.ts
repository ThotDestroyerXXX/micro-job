import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  registerSchema,
  RegisterFormData,
  LoginFormData,
  loginSchema,
} from "../config/auth-form.config";
import { authClient } from "@/lib/auth-client";
import { TERMS_VERSION } from "@/modules/legal/config/legal";
import { reloadAt } from "@/lib/full-reload";
import { toast } from "sonner";
import { authErrorMessage } from "../lib/auth-error";

export const useRegisterForm = () => {
  const form = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      username: "",
      email: "",
      password: "",
      confirmPassword: "",
      agreed: false,
    },
  });

  const onSubmit = async (values: RegisterFormData) => {
    const { firstName, lastName, username, email, password } = values;
    const { error } = await authClient.signUp.email({
      name: firstName + " " + lastName,
      username,
      displayUsername: username,
      email,
      password,
      // The form does not submit without the box ticked
      termsVersion: TERMS_VERSION,
    });

    if (error) {
      toast.error("Registration failed: " + authErrorMessage(error));
      return;
    }
    reloadAt("/otp-verification");
  };

  return {
    form,
    onSubmit,
    isLoading: form.formState.isSubmitting,
  };
};

export const useLoginForm = () => {
  const form = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: "",
      password: "",
    },
  });

  const onSubmit = async ({ username, password }: LoginFormData) => {
    const { error } = await authClient.signIn.username({
      username,
      password,
      rememberMe: true,
    });

    if (error) {
      toast.error("Login failed: " + authErrorMessage(error));
      return;
    }
    reloadAt("/");
  };

  return {
    form,
    onSubmit,
    isLoading: form.formState.isSubmitting,
  };
};
