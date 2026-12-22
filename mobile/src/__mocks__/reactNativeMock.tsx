import React from 'react';

const makeHost = (name: string) =>
  React.forwardRef(({ children, ...props }: Record<string, unknown>, ref: unknown) =>
    React.createElement(name, { ...props, ref }, children as React.ReactNode)
  );

export const View = makeHost('View');
export const Text = makeHost('Text');
export const Image = makeHost('Image');
export const ScrollView = makeHost('ScrollView');
export const SafeAreaView = makeHost('SafeAreaView');

export const Pressable = ({
  children,
  onPress,
  disabled,
  ...props
}: {
  children?: React.ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  [key: string]: unknown;
}) =>
  React.createElement(
    'Pressable',
    {
      ...props,
      disabled,
      onPress: disabled ? undefined : onPress,
    },
    children
  );

export const TextInput = ({
  value,
  onChangeText,
  placeholder,
  ...props
}: {
  value?: string;
  onChangeText?: (text: string) => void;
  placeholder?: string;
  [key: string]: unknown;
}) =>
  React.createElement('TextInput', {
    ...props,
    value,
    onChangeText,
    placeholder,
  });

export const Modal = ({
  visible,
  children,
  ...props
}: {
  visible?: boolean;
  children?: React.ReactNode;
  [key: string]: unknown;
}) => (visible === false ? null : React.createElement('Modal', props, children));

export const Switch = ({
  value,
  onValueChange,
  ...props
}: {
  value?: boolean;
  onValueChange?: (val: boolean) => void;
  [key: string]: unknown;
}) =>
  React.createElement('Switch', {
    ...props,
    value,
    onValueChange,
  });

export const StyleSheet = {
  create: <T extends Record<string, unknown>>(styles: T): T => styles,
  flatten: (style: unknown) => style,
};

export const NativeModules: Record<string, unknown> = {};
export const Platform = { OS: 'android', select: (obj: Record<string, unknown>) => obj.android };

export default {
  View,
  Text,
  Image,
  ScrollView,
  SafeAreaView,
  Pressable,
  TextInput,
  Modal,
  Switch,
  StyleSheet,
  NativeModules,
  Platform,
};
