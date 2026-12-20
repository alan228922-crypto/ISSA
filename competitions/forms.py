from django import forms


class CreateParticipantForm(forms.Form):
    team_number = forms.RegexField(label='隊伍編號', regex=r'^[0-9]{1,2}$', max_length=2)
    captain_student_id = forms.CharField(label='隊長學號（初始憑證）', max_length=128,
                                         widget=forms.PasswordInput(render_value=False))


class JoinParticipantForm(forms.Form):
    username = forms.CharField(label='既有賬號', max_length=150)
    same_team_verified = forms.BooleanField(label='已核實這是同一支隊伍')


class ReactivateParticipantForm(forms.Form):
    same_team_verified = forms.BooleanField(label='已核實這是同一支隊伍')


class DeactivateParticipantForm(forms.Form):
    confirmed = forms.BooleanField(label='確認僅停用此賽事的參賽資格，保留專案和歷史')
