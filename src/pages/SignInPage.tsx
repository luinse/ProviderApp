import { Title } from '@mantine/core';
import { SignInForm } from '@medplum/react';
import { JSX } from 'react';
import { useNavigate } from 'react-router';

export function SignInPage(): JSX.Element {
  const navigate = useNavigate();
  return (
    <SignInForm
      googleClientId="921088377005-3j1sa10vr6hj86jgmdfh2l53v3mp7lfi.apps.googleusercontent.com"
      onSuccess={() => navigate('/')?.catch(console.error)}
    >
      <img
        src="https://upload.wikimedia.org/wikipedia/commons/d/d3/National_Health_Service_%28England%29_logo.svg"
        alt="NHS Logo"
        height={32}
        style={{ marginBottom: '16px' }}
      />
      <Title>Sign in to Virtual Hospital</Title>
    </SignInForm>
  );
}
