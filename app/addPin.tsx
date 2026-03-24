import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
    Alert,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
} from "react-native";
import { usePinStore } from "./store";

export default function AddPinModal() {
  const router = useRouter();
  const params = useLocalSearchParams();

  // Is this an edit?
  const isEditing = !!params.id;

  const addPin = usePinStore((state) => state.addPin);
  const deletePin = usePinStore((state) => state.deletePin);

  const [title, setTitle] = useState((params.title as string) || "");
  const [description, setDescription] = useState(
    (params.description as string) || "",
  );
  const [lat, setLat] = useState((params.lat as string) || "");
  const [lng, setLng] = useState((params.lng as string) || "");

  const handleSave = () => {
    if (!title.trim() || !lat.trim() || !lng.trim()) {
      Alert.alert(
        "Missing Fields",
        "Please fill in Title, Latitude, and Longitude.",
      );
      return;
    }

    const pinData = {
      id: (params.id as string) || Date.now().toString(),
      title: title.trim(),
      description: description.trim(),
      latitude: parseFloat(lat),
      longitude: parseFloat(lng),
    };

    addPin(pinData);
    Keyboard.dismiss();
    router.back();
  };

  const handleDelete = () => {
    Alert.alert("Delete Pin", "Are you sure you want to remove this pin?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          deletePin(params.id as string);
          router.back();
        },
      },
    ]);
  };

  return (
    <View style={styles.outerContainer}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardView}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.modalSheet}>
            <View style={styles.header}>
              <View>
                {/* CONDITIONAL HEADER TEXT */}
                <Text style={styles.headerTitle}>
                  {isEditing ? "Update Pin" : "New Virtual Pin"}
                </Text>
                <Text style={styles.headerSubtitle}>
                  {isEditing
                    ? "Update the coordinates or name"
                    : "Set your virtual coordinates"}
                </Text>
              </View>

              <View style={{ flexDirection: "row", gap: 10 }}>
                {/* CONDITIONAL TRASH ICON */}
                {isEditing && (
                  <TouchableOpacity
                    onPress={handleDelete}
                    style={[styles.closeBtn, { backgroundColor: "#fee2e2" }]}
                  >
                    <Ionicons name="trash-outline" size={22} color="#ef4444" />
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => router.back()}
                  style={styles.closeBtn}
                >
                  <Ionicons name="close" size={24} color="#6b7280" />
                </TouchableOpacity>
              </View>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.inputGroup}>
                <Text style={styles.label}>LOCATION TITLE *</Text>
                <TextInput
                  style={styles.input}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="e.g. Nugegoda Station"
                />

                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>LATITUDE *</Text>
                    <TextInput
                      style={styles.input}
                      value={lat}
                      onChangeText={setLat}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.label}>LONGITUDE *</Text>
                    <TextInput
                      style={styles.input}
                      value={lng}
                      onChangeText={setLng}
                      keyboardType="numeric"
                    />
                  </View>
                </View>

                <Text style={styles.label}>DESCRIPTION</Text>
                <TextInput
                  style={[styles.input, styles.textArea]}
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Notes..."
                  multiline
                />
              </View>

              {/* CONDITIONAL BUTTON TEXT */}
              <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                <Text style={styles.saveBtnText}>
                  {isEditing ? "Update Location" : "Save Location"}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    flex: 1,
    backgroundColor: "white",
    justifyContent: "flex-start",
  },
  keyboardView: {
    flex: 1,
    justifyContent: "flex-start",
    backgroundColor: "white",
  },
  modalSheet: {
    backgroundColor: "white",
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    height: "80%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    elevation: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 25,
  },
  headerTitle: { fontSize: 24, fontWeight: "800", color: "#111827" },
  headerSubtitle: { fontSize: 13, color: "#6b7280", marginTop: 2 },
  closeBtn: {
    backgroundColor: "#f3f4f6",
    padding: 10,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  inputGroup: { marginTop: 10 },
  label: {
    fontSize: 10,
    fontWeight: "700",
    color: "#9ca3af",
    marginBottom: 8,
    marginLeft: 4,
  },
  input: {
    backgroundColor: "#f9fafb",
    padding: 16,
    borderRadius: 16,
    fontSize: 16,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    marginBottom: 20,
  },
  textArea: { height: 80, textAlignVertical: "top" },
  row: { flexDirection: "row" },
  saveBtn: {
    backgroundColor: "#111827",
    padding: 20,
    borderRadius: 20,
    alignItems: "center",
    marginTop: 10,
  },
  saveBtnText: { color: "white", fontWeight: "bold", fontSize: 18 },
});
